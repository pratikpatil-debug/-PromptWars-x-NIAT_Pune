import Papa from 'papaparse';
import type {
  CsvColumnInfo,
  CsvDelimiterOption,
  CsvDelimiterScore,
  CsvDocumentData,
  CsvRowIssue,
} from '../types/document.ts';

export const SUPPORTED_CSV_DELIMITERS: ReadonlyArray<{
  value: CsvDelimiterOption;
  label: string;
}> = [
  { value: ',', label: 'Comma (,)' },
  { value: ';', label: 'Semicolon (;)' },
  { value: '\t', label: 'Tab (\\t)' },
  { value: '|', label: 'Pipe (|)' },
];

export const SYNTHETIC_SAMPLE_CSV = [
  'Customer Name,Primary Email,Contact Phone,Tax PAN,Aadhaar Ref,Shipping Address,Notes',
  'Aarav Sharma,demo@example.test,+91 98765 43210,ABCDE1234F,2345 6789 9012,"Flat 402, Ember Enclave, Pune 411045","Repeat email: demo@example.test"',
  'Meera Nair,meera.nair@example.test,9123456789,PQRSX5678L,3456 7890 1234,"18 Marine Drive, Kochi 682011","Status: ""Verified""\nFollow-up with DEMO@example.test"',
  'Rohan Verma,demo@example.test,+91-9876543210,ABCDE1234F,, "22B Baker St, Lane 4",No PII in this trailing comment',
].join('\n');

export function getDefaultColumnLetterLabel(columnIndex: number): string {
  let num = columnIndex;
  let letters = '';
  while (num >= 0) {
    letters = String.fromCharCode(65 + (num % 26)) + letters;
    num = Math.floor(num / 26) - 1;
  }
  return `Column ${letters}`;
}

function stripSingleTrailingLineEnding(text: string): string {
  if (text.endsWith('\r\n')) {
    return text.slice(0, -2);
  }
  if (text.endsWith('\n')) {
    return text.slice(0, -1);
  }
  return text;
}

function detectCsvLineEnding(text: string): 'CRLF' | 'LF' {
  const crlfMatches = text.match(/\r\n/g)?.length ?? 0;
  const lfMatches = text.replace(/\r\n/g, '').match(/\n/g)?.length ?? 0;
  return crlfMatches > lfMatches ? 'CRLF' : 'LF';
}

function extractSampleSlice(decodedText: string, maxLines: number = 25): string {
  const lines: string[] = [];
  let inQuotes = false;
  let start = 0;

  for (let i = 0; i < decodedText.length; i += 1) {
    const ch = decodedText[i];
    if (ch === '"') {
      if (inQuotes && decodedText[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && (ch === '\n' || ch === '\r')) {
      const segment = decodedText.slice(start, i);
      if (segment.trim().length > 0) {
        lines.push(segment);
      }
      if (ch === '\r' && decodedText[i + 1] === '\n') {
        i += 1;
      }
      start = i + 1;
      if (lines.length >= maxLines) {
        break;
      }
    }
  }

  if (lines.length < maxLines && start < decodedText.length) {
    const tail = decodedText.slice(start);
    if (tail.trim().length > 0) {
      lines.push(tail);
    }
  }

  return lines.join('\n');
}

export interface DelimiterDetectionResult {
  delimiter: CsvDelimiterOption;
  confidence: 'unambiguous' | 'ambiguous';
  candidates: ReadonlyArray<CsvDelimiterScore>;
  notice?: string;
}

/**
 * Evaluates comma, semicolon, tab, and pipe across multi-row samples using
 * quote-aware Papa Parse inspection rather than single-line naive string splits.
 */
export function detectCsvDelimiter(decodedText: string): DelimiterDetectionResult {
  const sampleText = extractSampleSlice(decodedText, 25);
  const scores: CsvDelimiterScore[] = [];

  for (const candidate of SUPPORTED_CSV_DELIMITERS) {
    const parsed = Papa.parse<string[]>(sampleText, {
      delimiter: candidate.value,
      header: false,
      skipEmptyLines: true,
      quoteChar: '"',
      escapeChar: '"',
    });

    const rows = parsed.data;
    const totalSampleRows = rows.length;
    const widthCounts = new Map<number, number>();
    let maxCols = 0;

    for (const row of rows) {
      const len = row.length;
      if (len > maxCols) {
        maxCols = len;
      }
      widthCounts.set(len, (widthCounts.get(len) ?? 0) + 1);
    }

    let modalWidth = 1;
    let consistentRows = 0;
    for (const [width, count] of widthCounts.entries()) {
      if (width >= 2 && (count > consistentRows || (count === consistentRows && width > modalWidth))) {
        modalWidth = width;
        consistentRows = count;
      }
    }

    const quoteErrors = parsed.errors.filter(
      (e) => e.type === 'Quotes' || e.code === 'MissingQuotes' || e.code === 'InvalidQuotes',
    ).length;

    let score = 0;
    if (modalWidth >= 2 && consistentRows > 0) {
      const consistencyRatio = totalSampleRows > 0 ? consistentRows / totalSampleRows : 0;
      score = modalWidth * 10 + consistencyRatio * 50 - quoteErrors * 25;
      if (totalSampleRows >= 2 && consistentRows === totalSampleRows) {
        score += 20;
      }
    }

    scores.push({
      delimiter: candidate.value,
      label: candidate.label,
      columnCount: modalWidth,
      consistentRows,
      totalSampleRows,
      quoteErrors,
      score: Math.round(score * 100) / 100,
    });
  }

  const ranked = [...scores].sort((a, b) => b.score - a.score || b.columnCount - a.columnCount);
  const best = ranked[0];
  const runnerUp = ranked[1];

  const multiColumnViable = ranked.filter((item) => item.columnCount >= 2 && item.score > 0);

  // Single-column CSV with no delimiter candidates: default to comma safely
  if (multiColumnViable.length === 0 || !best) {
    return {
      delimiter: ',',
      confidence: 'unambiguous',
      candidates: ranked,
    };
  }

  // Ambiguous when top 2 delimiters produce plausible multi-column parses or score similarly on single row
  const closeTieOnSingleRow =
    best.totalSampleRows <= 1 &&
    runnerUp !== undefined &&
    runnerUp.columnCount >= 2 &&
    runnerUp.quoteErrors === 0;
  const closeMultiRowScore =
    runnerUp !== undefined &&
    runnerUp.columnCount >= 2 &&
    runnerUp.quoteErrors === 0 &&
    best.score - runnerUp.score < 12;

  if (closeTieOnSingleRow || closeMultiRowScore) {
    return {
      delimiter: best.delimiter,
      confidence: 'ambiguous',
      candidates: ranked,
      notice: `Multiple delimiters (${best.label} and ${runnerUp?.label}) appear plausible. NEEDS USER CONFIRMATION before scanning.`,
    };
  }

  return {
    delimiter: best.delimiter,
    confidence: 'unambiguous',
    candidates: ranked,
  };
}

export interface CsvParseOptions {
  delimiter?: CsvDelimiterOption;
  delimiterConfirmedByUser?: boolean;
  hasHeaderRow?: boolean;
  scanHeadersEnabled?: boolean;
  previousColumnSelection?: ReadonlyArray<boolean>;
  maxCellsLimit?: number;
}

/**
 * Parses CSV with RFC 4180 quote/escaped-quote/multiline handling via Papa Parse,
 * preserving uneven/malformed row telemetry instead of dropping structure silently.
 */
export function parseCsvDocument(
  decodedText: string,
  options: CsvParseOptions = {},
): CsvDocumentData {
  const delimiterDetection = detectCsvDelimiter(decodedText);
  const chosenDelimiter = options.delimiter ?? delimiterDetection.delimiter;
  const hasHeaderRow = options.hasHeaderRow ?? true;
  const scanHeadersEnabled = options.scanHeadersEnabled ?? false;
  const lineEndingStyle = detectCsvLineEnding(decodedText);

  const normalizedSource = stripSingleTrailingLineEnding(decodedText);
  const parsed = Papa.parse<string[]>(normalizedSource, {
    delimiter: chosenDelimiter,
    header: false,
    skipEmptyLines: false,
    quoteChar: '"',
    escapeChar: '"',
  });

  const allRawRows = parsed.data.map((row) => row.map((cell) => (cell ?? '')));
  const headerCells: string[] =
    hasHeaderRow && allRawRows.length > 0 ? [...(allRawRows[0] ?? [])] : [];
  const dataRows: string[][] = hasHeaderRow ? allRawRows.slice(1) : allRawRows;

  let maxCols = headerCells.length;
  for (const row of dataRows) {
    if (row.length > maxCols) {
      maxCols = row.length;
    }
  }

  const expectedColumnCount =
    headerCells.length > 0 ? headerCells.length : (dataRows[0]?.length ?? maxCols);

  const rawHeaderFreq = new Map<string, number>();
  for (let colIdx = 0; colIdx < maxCols; colIdx += 1) {
    const raw = (headerCells[colIdx] ?? '').trim();
    if (raw.length > 0) {
      rawHeaderFreq.set(raw, (rawHeaderFreq.get(raw) ?? 0) + 1);
    }
  }

  const columns: CsvColumnInfo[] = [];
  for (let colIdx = 0; colIdx < maxCols; colIdx += 1) {
    const rawHeaderText = headerCells[colIdx] ?? '';
    const trimmed = rawHeaderText.trim();
    const isDuplicateHeader = trimmed.length > 0 && (rawHeaderFreq.get(trimmed) ?? 0) > 1;
    const baseLabel = trimmed.length > 0 ? rawHeaderText : getDefaultColumnLetterLabel(colIdx);
    const displayName = isDuplicateHeader ? `${baseLabel} (Col ${colIdx + 1})` : baseLabel;

    let nonEmptyRowCount = 0;
    for (const row of dataRows) {
      const val = row[colIdx] ?? '';
      if (val.trim().length > 0) {
        nonEmptyRowCount += 1;
      }
    }

    const prevSelected = options.previousColumnSelection?.[colIdx];
    columns.push({
      columnIndex: colIdx,
      rawHeaderText,
      displayName,
      isDuplicateHeader,
      nonEmptyRowCount,
      selectedForScan: prevSelected ?? true,
      headerSelectedForScan: scanHeadersEnabled,
    });
  }

  const rowIssues: CsvRowIssue[] = [];
  const malformedSet = new Set<number>();

  // Record Papa Parse quote / syntax errors against exact rows
  for (let i = 0; i < parsed.errors.length; i += 1) {
    const err = parsed.errors[i];
    if (!err) {
      continue;
    }
    const rawRowIdx = err.row ?? 0;
    const dataRowIdx = hasHeaderRow ? rawRowIdx - 1 : rawRowIdx;
    const isQuoteError =
      err.type === 'Quotes' || err.code === 'MissingQuotes' || err.code === 'InvalidQuotes';

    if (dataRowIdx >= 0 && isQuoteError) {
      malformedSet.add(dataRowIdx);
    }

    rowIssues.push({
      id: `papa-err-${i + 1}`,
      rowIndex: dataRowIdx,
      rowNumber: rawRowIdx + 1,
      issueType: isQuoteError
        ? 'QUOTING_ERROR'
        : err.type === 'FieldMismatch'
          ? 'FIELD_COUNT_MISMATCH'
          : 'PARSER_WARNING',
      severity: isQuoteError ? 'error' : 'warning',
      message: err.message,
      processingStatus: isQuoteError ? 'FAILED' : 'PARTIAL',
    });
  }

  // Flag uneven rows when they differ from expected header/first-row column count
  if (expectedColumnCount > 0) {
    for (let r = 0; r < dataRows.length; r += 1) {
      const row = dataRows[r] ?? [];
      const isSingleEmptyBlankLine = row.length === 1 && row[0] === '';
      if (row.length !== expectedColumnCount && !malformedSet.has(r)) {
        rowIssues.push({
          id: `uneven-row-${r + 1}`,
          rowIndex: r,
          rowNumber: hasHeaderRow ? r + 2 : r + 1,
          issueType: isSingleEmptyBlankLine ? 'UNEVEN_ROW' : 'FIELD_COUNT_MISMATCH',
          severity: 'warning',
          message: isSingleEmptyBlankLine
            ? `Empty row at line ${hasHeaderRow ? r + 2 : r + 1} (preserved structurally).`
            : `Row ${hasHeaderRow ? r + 2 : r + 1} has ${row.length} column(s), expected ${expectedColumnCount}.`,
          processingStatus: isSingleEmptyBlankLine ? 'PROCESSED' : 'PARTIAL',
        });
      }
    }
  }

  const parsingWarnings: string[] = [];
  const totalCells = dataRows.length * maxCols;
  if (options.maxCellsLimit && totalCells > options.maxCellsLimit) {
    parsingWarnings.push(
      `CSV contains ${totalCells.toLocaleString()} cells, exceeding the safe local scan limit of ${options.maxCellsLimit.toLocaleString()} cells. Reduce column selection or split the file.`,
    );
  }
  if (!options.delimiter && delimiterDetection.confidence === 'ambiguous' && delimiterDetection.notice) {
    parsingWarnings.push(delimiterDetection.notice);
  }
  const hasDuplicateHeaders = columns.some((c) => c.isDuplicateHeader);
  if (hasDuplicateHeaders) {
    parsingWarnings.push(
      'Duplicate column headers detected; internal column indexes keep each column isolated.',
    );
  }

  return {
    rawDecodedText: decodedText,
    delimiter: chosenDelimiter,
    delimiterConfidence: options.delimiterConfirmedByUser
      ? 'unambiguous'
      : delimiterDetection.confidence,
    delimiterConfirmedByUser: Boolean(options.delimiterConfirmedByUser || options.delimiter),
    delimiterCandidates: delimiterDetection.candidates,
    lineEndingStyle,
    hasHeaderRow,
    scanHeadersEnabled,
    headerCells,
    rows: dataRows,
    columns,
    rowIssues,
    malformedRowIndices: [...malformedSet].sort((a, b) => a - b),
    totalRows: dataRows.length,
    totalColumns: maxCols,
    parsingWarnings,
  };
}
