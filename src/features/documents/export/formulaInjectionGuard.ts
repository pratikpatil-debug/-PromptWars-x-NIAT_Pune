import type {
  CsvColumnInfo,
  CsvFormulaFinding,
  CsvFormulaPolicy,
} from '../types/document.ts';

export const FORMULA_INJECTION_DISCLAIMER =
  'Safe CSV export prefixes formula-like cells (=, @, or formula-shaped +/- or control-prefixed entries) with a single apostrophe (\'). This reduces common spreadsheet formula interpretation risks but does not guarantee uniform behavior across every spreadsheet viewer.';

/**
 * Checks whether a UTF-16 code unit represents ASCII whitespace/control padding or
 * Unicode space / zero-width / bidirectional formatting characters that attackers
 * use to disguise leading formula triggers.
 */
function isLeadingFormulaPadCharCode(code: number): boolean {
  return (
    code <= 32 ||
    code === 0x00a0 ||
    code === 0x1680 ||
    (code >= 0x2000 && code <= 0x200f) ||
    (code >= 0x2028 && code <= 0x202f) ||
    code === 0x205f ||
    code === 0x3000 ||
    code === 0xfeff
  );
}

function hasAsciiControlChar(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) < 32) {
      return true;
    }
  }
  return false;
}

/**
 * Inspects a cell string for spreadsheet formula-injection prefixes (=, @, or
 * formula-shaped +/- expressions including leading whitespace/control/zero-width
 * characters), while avoiding false alterations to ordinary numeric scalars
 * (-42, -3.14) and masked phone strings (+XX XXXXX).
 */
export function inspectFormulaCellRisk(value: string): {
  suspicious: boolean;
  prefixChar: string;
} {
  if (value.length === 0) {
    return { suspicious: false, prefixChar: '' };
  }

  let padEnd = 0;
  while (padEnd < value.length && isLeadingFormulaPadCharCode(value.charCodeAt(padEnd))) {
    padEnd += 1;
  }
  const leadingPad = value.slice(0, padEnd);
  const trimmedStart = value.slice(padEnd);
  const firstChar = trimmedStart[0] ?? '';
  const hasControlPad = hasAsciiControlChar(leadingPad);

  if (hasControlPad && trimmedStart.length > 0) {
    return { suspicious: true, prefixChar: `[ctrl]+${firstChar}` };
  }

  if (firstChar === '=' || firstChar === '@') {
    return {
      suspicious: true,
      prefixChar: leadingPad.length > 0 ? `[ws]+${firstChar}` : firstChar,
    };
  }

  if (firstChar === '+' || firstChar === '-') {
    // Ordinary negative scalar (-42, -12.50) without control padding is safe
    if (firstChar === '-' && /^-\d+(?:\.\d+)?$/.test(trimmedStart)) {
      return { suspicious: false, prefixChar: '' };
    }

    // Plain space-separated international phone digits (+91 9876543210) without operators
    if (firstChar === '+' && /^\+\d{1,3}(?:\s+\d{2,10})+$/.test(trimmedStart)) {
      return { suspicious: false, prefixChar: '' };
    }

    // Masked phone token containing mask chars ('X' or multi-'*') and no arithmetic/formula operators
    if (
      firstChar === '+' &&
      /^\+[0-9X*][0-9X* .-]{2,}$/.test(trimmedStart) &&
      (trimmedStart.includes('X') || /\*{2,}/.test(trimmedStart)) &&
      !trimmedStart.slice(1).includes('+') &&
      !/\d\s*[-*/]\s*\d/.test(trimmedStart)
    ) {
      return { suspicious: false, prefixChar: '' };
    }

    return {
      suspicious: true,
      prefixChar: leadingPad.length > 0 ? `[ws]+${firstChar}` : firstChar,
    };
  }

  // Leading ASCII control char at start of cell even when remainder is whitespace
  if (value.startsWith('\t') || value.startsWith('\r') || value.startsWith('\n')) {
    return { suspicious: true, prefixChar: value[0] === '\t' ? '\\t' : value[0] === '\r' ? '\\r' : '\\n' };
  }

  return { suspicious: false, prefixChar: '' };
}

function redactFindingPreview(value: string): string {
  const collapsed = value.replace(/\r?\n/g, ' ');
  return collapsed.length > 36 ? `${collapsed.slice(0, 36)}…` : collapsed;
}

/**
 * Inspects all header and data cells cleanly and creates an export-only matrix
 * according to the selected CsvFormulaPolicy without mutating in-memory data.
 */
export function applyCsvFormulaPolicy(params: {
  headerCells: ReadonlyArray<string>;
  rows: ReadonlyArray<ReadonlyArray<string>>;
  hasHeaderRow: boolean;
  columns: ReadonlyArray<CsvColumnInfo>;
  policy: CsvFormulaPolicy;
}): {
  exportHeaderCells: string[];
  exportRows: string[][];
  findings: CsvFormulaFinding[];
} {
  const { headerCells, rows, hasHeaderRow, columns, policy } = params;
  const colNameMap = new Map(columns.map((c) => [c.columnIndex, c.displayName]));
  const findings: CsvFormulaFinding[] = [];

  const processCell = (
    value: string,
    isHeader: boolean,
    rowIndex: number,
    rowNumber: number,
    colIdx: number,
  ): string => {
    const risk = inspectFormulaCellRisk(value);
    if (!risk.suspicious) {
      return value;
    }

    const colName = colNameMap.get(colIdx) ?? `Col ${colIdx + 1}`;
    const neutralizedValue = `'${value}`;
    findings.push({
      id: `frm-${isHeader ? 'h' : rowIndex}-${colIdx}`,
      isHeader,
      rowIndex,
      rowNumber,
      columnIndex: colIdx,
      columnDisplayName: colName,
      cellReference: isHeader ? `Header · ${colName}` : `Row ${rowNumber} · ${colName}`,
      prefixChar: risk.prefixChar,
      previewValue: redactFindingPreview(value),
      neutralizedPreview: redactFindingPreview(neutralizedValue),
    });

    return policy === 'safe_prefix_neutralize' ? neutralizedValue : value;
  };

  const exportHeaderCells = hasHeaderRow
    ? headerCells.map((cell, colIdx) => processCell(cell, true, -1, 0, colIdx))
    : [];

  const exportRows = rows.map((row, rowIdx) => {
    const displayRowNum = hasHeaderRow ? rowIdx + 2 : rowIdx + 1;
    return row.map((cell, colIdx) => processCell(cell, false, rowIdx, displayRowNum, colIdx));
  });

  return {
    exportHeaderCells,
    exportRows,
    findings,
  };
}
