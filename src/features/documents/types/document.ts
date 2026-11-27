import type { DetectedEntity } from '../../detection/types/detection.ts';
import type {
  EntitySelectionState,
  SanitizationMode,
  SanitizationResult,
} from '../../sanitization/types/redaction.ts';

export type SupportedDocumentExtension = 'txt' | 'csv';

export type SupportedTextEncoding = 'utf-8' | 'utf-8-bom' | 'utf-16le' | 'utf-16be';

export type LineEndingStyle = 'LF' | 'CRLF' | 'MIXED' | 'NONE';

export type CsvDelimiterOption = ',' | ';' | '\t' | '|';

export type CsvFormulaPolicy = 'safe_prefix_neutralize' | 'preserve_raw_with_warning';

export type DocumentLifecycleState =
  | 'IDLE'
  | 'FILE_SELECTED'
  | 'VALIDATING'
  | 'READING'
  | 'PARSING'
  | 'NEEDS_USER_CONFIRMATION'
  | 'READY_TO_SCAN'
  | 'SCANNING'
  | 'REVIEW_REQUIRED'
  | 'READY_TO_SANITIZE'
  | 'SANITIZING'
  | 'VERIFYING'
  | 'READY_TO_EXPORT'
  | 'DOWNLOADING'
  | 'COMPLETED'
  | 'WARNING'
  | 'FAILED'
  | 'CANCELLED';

export interface DocumentResourceLimits {
  maxTxtBytes: number;
  maxCsvBytes: number;
  maxCsvCells: number;
}

export interface DocumentFileMetadata {
  fileName: string;
  extension: string;
  normalizedExtension: SupportedDocumentExtension | null;
  fileSizeBytes: number;
  mimeType: string;
  bomDetected: 'utf-8-bom' | 'utf-16le' | 'utf-16be' | 'none';
  detectedEncoding: SupportedTextEncoding | 'unknown';
  selectedEncoding: SupportedTextEncoding;
  hasEncodingError: boolean;
  encodingErrorMessage?: string;
  validationStatus: 'VALID' | 'NEEDS_CONFIRMATION' | 'INVALID';
  validationMessage?: string;
}

export interface TxtDocumentData {
  decodedText: string;
  charCount: number;
  lineCount: number;
  lineEndingStyle: LineEndingStyle;
}

export interface CsvDelimiterScore {
  delimiter: CsvDelimiterOption;
  label: string;
  columnCount: number;
  consistentRows: number;
  totalSampleRows: number;
  quoteErrors: number;
  score: number;
}

export interface CsvRowIssue {
  id: string;
  rowIndex: number; // -1 for header, >= 0 for data row index
  rowNumber: number; // 1-based display row index (or 0 for header)
  columnIndex?: number;
  columnName?: string;
  issueType:
    | 'QUOTING_ERROR'
    | 'UNEVEN_ROW'
    | 'FIELD_COUNT_MISMATCH'
    | 'PARSER_WARNING'
    | 'INVALID_ROW';
  severity: 'warning' | 'error';
  message: string;
  processingStatus: 'PROCESSED' | 'PARTIAL' | 'SKIPPED' | 'FAILED';
}

export interface CsvColumnInfo {
  columnIndex: number;
  rawHeaderText: string;
  displayName: string;
  isDuplicateHeader: boolean;
  nonEmptyRowCount: number;
  selectedForScan: boolean;
  headerSelectedForScan: boolean;
}

export interface CsvDocumentData {
  rawDecodedText: string;
  delimiter: CsvDelimiterOption;
  delimiterConfidence: 'unambiguous' | 'ambiguous';
  delimiterConfirmedByUser: boolean;
  delimiterCandidates: ReadonlyArray<CsvDelimiterScore>;
  lineEndingStyle: 'CRLF' | 'LF';
  hasHeaderRow: boolean;
  scanHeadersEnabled: boolean;
  headerCells: ReadonlyArray<string>;
  rows: ReadonlyArray<ReadonlyArray<string>>;
  columns: ReadonlyArray<CsvColumnInfo>;
  rowIssues: ReadonlyArray<CsvRowIssue>;
  malformedRowIndices: ReadonlyArray<number>;
  totalRows: number;
  totalColumns: number;
  parsingWarnings: ReadonlyArray<string>;
}

export interface CsvCellEntityMatch {
  id: string;
  entity: DetectedEntity; // startIndex/endIndex are strictly cell-local UTF-16 indices
  isHeaderCell: boolean;
  rowIndex: number;
  rowNumber: number;
  columnIndex: number;
  columnDisplayName: string;
  cellReference: string;
  selectionState: EntitySelectionState;
}

export interface CsvScanResult {
  matches: ReadonlyArray<CsvCellEntityMatch>;
  totalInspectedCells: number;
  totalOccurrences: number;
  uniqueEntities: number;
  requiresReviewCount: number;
  durationMs: number;
  cancelled: boolean;
}

export interface DocumentSanitizedTxtResult {
  sanitizationResult: SanitizationResult;
  originalText: string;
  sanitizedText: string;
  excludedOccurrences: number;
  requiresReviewOccurrences: number;
}

export interface CsvFormulaFinding {
  id: string;
  isHeader: boolean;
  rowIndex: number;
  rowNumber: number;
  columnIndex: number;
  columnDisplayName: string;
  cellReference: string;
  prefixChar: string;
  previewValue: string;
  neutralizedPreview: string;
}

export interface DocumentSanitizedCsvResult {
  sanitizedHeaderCells: ReadonlyArray<string>;
  sanitizedRows: ReadonlyArray<ReadonlyArray<string>>;
  sanitizedCellCount: number;
  modifiedCellKeys: ReadonlyArray<string>;
  replacedByCellKey: Readonly<Record<string, ReadonlyArray<string>>>;
  headerEntitiesModified: number;
  processedRowsCount: number;
  partialRowsCount: number;
  skippedRowsCount: number;
  failedRowsCount: number;
  rowIssues: ReadonlyArray<CsvRowIssue>;
  totalInspectedCells: number;
  totalDetectedOccurrences: number;
  uniqueEntities: number;
  sanitizedOccurrences: number;
  excludedOccurrences: number;
  requiresReviewOccurrences: number;
  durationMs: number;
  modeUsed: SanitizationMode;
}

export interface DocumentIntegrityCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface DocumentIntegrityReport {
  passed: boolean;
  hasPartialIssues: boolean;
  checks: ReadonlyArray<DocumentIntegrityCheckItem>;
  failureReasons: ReadonlyArray<string>;
  warnings: ReadonlyArray<string>;
}

export interface DocumentExportBundle {
  blob: Blob;
  fileName: string;
  mimeType: string;
  byteLength: number;
  serializedContent: string;
  formulaFindings: ReadonlyArray<CsvFormulaFinding>;
  formulaPolicyApplied: CsvFormulaPolicy;
  isPartialExport: boolean;
}
