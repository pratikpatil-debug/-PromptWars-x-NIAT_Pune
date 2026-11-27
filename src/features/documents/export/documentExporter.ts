import Papa from 'papaparse';
import type {
  CsvDocumentData,
  CsvFormulaPolicy,
  DocumentExportBundle,
  DocumentSanitizedCsvResult,
  SupportedDocumentExtension,
  SupportedTextEncoding,
} from '../types/document.ts';
import { applyCsvFormulaPolicy } from './formulaInjectionGuard.ts';

/**
 * Generates a collision-safe download filename ending in `_sanitized.<ext>`
 * (or `_partial_sanitized.<ext>` for user-confirmed partial CSV exports)
 * so the source file is never overwritten.
 */
function sanitizeFileStemChars(raw: string): string {
  const forbidden = new Set(['/', '\\', ':', '*', '?', '"', '<', '>', '|']);
  return Array.from(raw)
    .map((ch) => (ch.charCodeAt(0) < 32 || forbidden.has(ch) ? '_' : ch))
    .join('');
}

export function buildSafeSanitizedFileName(
  originalName: string,
  extension: SupportedDocumentExtension,
  isPartialExport: boolean = false,
): string {
  const sanitizedBaseRaw = sanitizeFileStemChars(originalName.trim()).replace(/\.+$/g, '');

  const expectedExtSuffix = `.${extension}`;
  const withoutExt = sanitizedBaseRaw.toLowerCase().endsWith(expectedExtSuffix)
    ? sanitizedBaseRaw.slice(0, -expectedExtSuffix.length)
    : sanitizedBaseRaw;

  const cleanStem = withoutExt.length > 0 ? withoutExt : 'nulvyra_document';
  const suffix = isPartialExport ? '_partial_sanitized' : '_sanitized';
  return `${cleanStem}${suffix}.${extension}`;
}

/**
 * Encodes text cleanly in the selected encoding while keeping line endings untouched.
 */
export function encodeTextWithEncoding(
  text: string,
  encoding: SupportedTextEncoding,
): Uint8Array {
  if (encoding === 'utf-8-bom') {
    const utf8 = new TextEncoder().encode(text);
    const out = new Uint8Array(3 + utf8.length);
    out[0] = 0xef;
    out[1] = 0xbb;
    out[2] = 0xbf;
    out.set(utf8, 3);
    return out;
  }

  if (encoding === 'utf-16le' || encoding === 'utf-16be') {
    const out = new Uint8Array(2 + text.length * 2);
    if (encoding === 'utf-16le') {
      out[0] = 0xff;
      out[1] = 0xfe;
      for (let i = 0; i < text.length; i += 1) {
        const code = text.charCodeAt(i);
        out[2 + i * 2] = code & 0xff;
        out[2 + i * 2 + 1] = (code >> 8) & 0xff;
      }
    } else {
      out[0] = 0xfe;
      out[1] = 0xff;
      for (let i = 0; i < text.length; i += 1) {
        const code = text.charCodeAt(i);
        out[2 + i * 2] = (code >> 8) & 0xff;
        out[2 + i * 2 + 1] = code & 0xff;
      }
    }
    return out;
  }

  return new TextEncoder().encode(text);
}

export function buildTxtExportBundle(params: {
  originalFileName: string;
  sanitizedText: string;
  encoding: SupportedTextEncoding;
}): DocumentExportBundle {
  const { originalFileName, sanitizedText, encoding } = params;
  const encodedBytes = encodeTextWithEncoding(sanitizedText, encoding);
  const mimeCharset = encoding === 'utf-16le' || encoding === 'utf-16be' ? 'utf-16' : 'utf-8';
  const mimeType = `text/plain;charset=${mimeCharset}`;
  const bufferCopy = new Uint8Array(encodedBytes);
  const blob = new Blob([bufferCopy], { type: mimeType });

  return {
    blob,
    fileName: buildSafeSanitizedFileName(originalFileName, 'txt', false),
    mimeType,
    byteLength: encodedBytes.byteLength,
    serializedContent: sanitizedText,
    formulaFindings: [],
    formulaPolicyApplied: 'preserve_raw_with_warning',
    isPartialExport: false,
  };
}

export function buildCsvExportBundle(params: {
  originalFileName: string;
  csvData: CsvDocumentData;
  sanitizedResult: DocumentSanitizedCsvResult;
  encoding: SupportedTextEncoding;
  formulaPolicy: CsvFormulaPolicy;
  isPartialExport?: boolean;
}): DocumentExportBundle {
  const {
    originalFileName,
    csvData,
    sanitizedResult,
    encoding,
    formulaPolicy,
    isPartialExport = false,
  } = params;

  const malformedSet = new Set(csvData.malformedRowIndices);
  const validRows = isPartialExport
    ? sanitizedResult.sanitizedRows.filter((_, idx) => !malformedSet.has(idx))
    : sanitizedResult.sanitizedRows;

  const { exportHeaderCells, exportRows, findings } = applyCsvFormulaPolicy({
    headerCells: sanitizedResult.sanitizedHeaderCells,
    rows: validRows,
    hasHeaderRow: csvData.hasHeaderRow,
    columns: csvData.columns,
    policy: formulaPolicy,
  });

  const matrix: string[][] = csvData.hasHeaderRow
    ? [exportHeaderCells, ...exportRows]
    : exportRows;

  const serializedCsv = Papa.unparse(matrix, {
    delimiter: csvData.delimiter,
    newline: csvData.lineEndingStyle === 'CRLF' ? '\r\n' : '\n',
    quoteChar: '"',
    escapeChar: '"',
    escapeFormulae: false,
  });

  const targetEncoding: SupportedTextEncoding =
    encoding === 'utf-8-bom' || encoding === 'utf-16le' || encoding === 'utf-16be'
      ? encoding
      : 'utf-8';
  const encodedBytes = encodeTextWithEncoding(serializedCsv, targetEncoding);
  const mimeCharset =
    targetEncoding === 'utf-16le' || targetEncoding === 'utf-16be' ? 'utf-16' : 'utf-8';
  const mimeType = `text/csv;charset=${mimeCharset}`;
  const bufferCopy = new Uint8Array(encodedBytes);
  const blob = new Blob([bufferCopy], { type: mimeType });

  return {
    blob,
    fileName: buildSafeSanitizedFileName(originalFileName, 'csv', isPartialExport),
    mimeType,
    byteLength: encodedBytes.byteLength,
    serializedContent: serializedCsv,
    formulaFindings: findings,
    formulaPolicyApplied: formulaPolicy,
    isPartialExport,
  };
}

export interface DownloadUrlAdapter {
  createObjectURL: (blob: Blob) => string;
  revokeObjectURL: (url: string) => void;
  triggerAnchorDownload?: (url: string, fileName: string) => void;
  scheduleCleanup?: (fn: () => void) => void;
}

/**
 * Initiates an explicit browser file download from an in-memory Blob and
 * revokes temporary object URLs promptly afterwards.
 */
export function triggerBrowserFileDownload(
  bundle: DocumentExportBundle,
  adapter?: DownloadUrlAdapter,
): { initiated: boolean; objectUrl: string } {
  const createUrl =
    adapter?.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeUrl =
    adapter?.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url));

  const objectUrl = createUrl(bundle.blob);
  try {
    if (adapter?.triggerAnchorDownload) {
      adapter.triggerAnchorDownload(objectUrl, bundle.fileName);
    } else if (typeof document !== 'undefined') {
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = bundle.fileName;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    }
    return { initiated: true, objectUrl };
  } finally {
    if (adapter?.scheduleCleanup) {
      adapter.scheduleCleanup(() => revokeUrl(objectUrl));
    } else if (typeof window !== 'undefined') {
      window.setTimeout(() => revokeUrl(objectUrl), 1000);
    } else {
      revokeUrl(objectUrl);
    }
  }
}
