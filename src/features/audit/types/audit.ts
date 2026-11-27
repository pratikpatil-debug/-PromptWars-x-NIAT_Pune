import type {
  DetectionEntityType,
  DetectionPreset,
} from '../../detection/types/detection.ts';
import type {
  CsvDelimiterOption,
  CsvFormulaPolicy,
  SupportedTextEncoding,
} from '../../documents/types/document.ts';
import type {
  SanitizationMode,
  SanitizationPresetId,
} from '../../sanitization/types/redaction.ts';

export type AuditSourceType = 'raw_text' | 'txt' | 'csv';

export type AuditOperationStatus = 'COMPLETED' | 'PARTIAL' | 'FAILED' | 'CANCELLED';

export type AuditEventKind =
  | 'raw_text_completed'
  | 'txt_completed'
  | 'csv_completed'
  | 'detection_completed'
  | 'sanitization_completed'
  | 'comparison_generated'
  | 'report_generated'
  | 'export_initiated'
  | 'operation_failed'
  | 'operation_cancelled'
  | 'session_cleared'
  | 'retention_updated';

export type AuditReportFormat = 'json' | 'txt' | 'csv';

export interface AuditCategoryBreakdown {
  category: DetectionEntityType | 'manual';
  label: string;
  detectedOccurrences: number;
  uniqueEntities: number;
  sanitizedOccurrences: number;
}

/**
 * Strictly non-sensitive configuration metadata log (deterministic processing
 * settings only — never AI prompts, raw text, custom terms, or secret mappings).
 */
export interface ProcessingConfigSnapshotMeta {
  detectionPreset: DetectionPreset;
  enabledAdvancedCategoriesCount: number;
  enabledCategories: ReadonlyArray<DetectionEntityType>;
  sanitizationMode?: SanitizationMode;
  sanitizationPresetUsed?: SanitizationPresetId | null;
  delimiterUsed?: CsvDelimiterOption;
  encodingUsed?: SupportedTextEncoding;
  hasHeaderRow?: boolean;
  scanHeadersEnabled?: boolean;
  selectedColumnIndices?: ReadonlyArray<number>;
  formulaPolicy?: CsvFormulaPolicy;
}

export interface AuditDocumentNonSensitiveMetrics {
  charCount?: number;
  lineCount?: number;
  rowCount?: number;
  columnCount?: number;
  inspectedCellCount?: number;
  sanitizedCellCount?: number;
  skippedRowCount?: number;
  parserWarningsCount?: number;
  formulaFindingsCount?: number;
}

export interface UnifiedAuditOperation {
  operationId: string;
  timestampIso: string;
  localDateKey: string; // Local YYYY-MM-DD
  localTimeLabel: string;
  sourceType: AuditSourceType;
  documentFormat: 'TEXT' | 'TXT' | 'CSV';
  status: AuditOperationStatus;
  durationMs: number;
  uniqueEntitiesDetected: number;
  totalOccurrencesDetected: number;
  totalOccurrencesSanitized: number;
  excludedOccurrences: number;
  requiresReviewOccurrences: number;
  rejectedFalsePositives: number;
  manualRedactionsCount: number;
  categoryBreakdown: ReadonlyArray<AuditCategoryBreakdown>;
  integrityStatus: 'VERIFIED' | 'WARNING' | 'FAILED' | 'NOT_APPLICABLE';
  exportInitiated: boolean;
  exportFormat?: 'TXT' | 'CSV';
  documentMetrics?: AuditDocumentNonSensitiveMetrics;
  comparisonSummary?: {
    changedUnitsCount: number;
    unchangedUnitsCount: number;
    diffGenerated: boolean;
  };
  configLog: ProcessingConfigSnapshotMeta;
  notes: ReadonlyArray<string>;
}

export interface UnifiedAuditEvent {
  eventId: string;
  timestampIso: string;
  localDateKey: string;
  localTimeLabel: string;
  kind: AuditEventKind;
  title: string;
  description: string;
  sourceType: AuditSourceType | 'system';
  modeUsed?: SanitizationMode;
  status: 'success' | 'warning' | 'danger' | 'neutral';
  operationId?: string;
}

export interface AuditAggregateMetrics {
  totalOperations: number;
  rawTextOperations: number;
  txtOperations: number;
  csvOperations: number;
  successfulOperations: number;
  partialOperations: number;
  failedOperations: number;
  cancelledOperations: number;
  totalDetectedOccurrences: number;
  summedUniqueEntitiesPerOperation: number;
  totalSanitizedOccurrences: number;
  excludedOccurrences: number;
  rejectedFalsePositives: number;
  exportedDocumentsCount: number;
  categoriesAggregated: ReadonlyArray<AuditCategoryBreakdown>;
  modeCounts: Record<SanitizationMode, number>;
}
