import type {
  AuditCategoryBreakdown,
  ProcessingConfigSnapshotMeta,
  UnifiedAuditOperation,
} from '../audit/types/audit.ts';
import type {
  AdvancedEntityType,
  DetectionEngineResult,
  DetectionPreset,
} from '../detection/types/detection.ts';
import type {
  SanitizationMode,
  SanitizationPresetId,
} from '../sanitization/types/redaction.ts';
import type {
  CsvCellEntityMatch,
  CsvDocumentData,
  CsvFormulaPolicy,
  DocumentIntegrityReport,
  DocumentSanitizedCsvResult,
  DocumentSanitizedTxtResult,
  SupportedTextEncoding,
  TxtDocumentData,
} from './types/document.ts';

export type NewDocumentOperationInput = Omit<
  UnifiedAuditOperation,
  'operationId' | 'timestampIso' | 'localDateKey' | 'localTimeLabel'
>;

export function buildDocumentConfigLog(params: {
  detectionPreset: DetectionPreset;
  enabledAdvancedCategories: ReadonlyArray<AdvancedEntityType>;
  selectedMode: SanitizationMode;
  sanitizationPreset: SanitizationPresetId | null;
  encodingUsed: SupportedTextEncoding;
  csvData?: CsvDocumentData | null;
  formulaPolicy?: CsvFormulaPolicy;
}): ProcessingConfigSnapshotMeta {
  const {
    detectionPreset,
    enabledAdvancedCategories,
    selectedMode,
    sanitizationPreset,
    encodingUsed,
    csvData,
    formulaPolicy,
  } = params;

  const base: ProcessingConfigSnapshotMeta = {
    detectionPreset,
    enabledAdvancedCategoriesCount:
      detectionPreset === 'advanced_india' ? enabledAdvancedCategories.length : 0,
    enabledCategories:
      detectionPreset === 'advanced_india' ? [...enabledAdvancedCategories] : [],
    sanitizationMode: selectedMode,
    sanitizationPresetUsed: sanitizationPreset,
    encodingUsed,
  };

  if (!csvData) {
    return base;
  }

  return {
    ...base,
    delimiterUsed: csvData.delimiter,
    hasHeaderRow: csvData.hasHeaderRow,
    scanHeadersEnabled: csvData.scanHeadersEnabled,
    selectedColumnIndices: csvData.columns
      .filter((col) => col.selectedForScan)
      .map((col) => col.columnIndex),
    formulaPolicy,
  };
}

export function buildDocumentLifecycleFailureOperation(params: {
  ext: 'txt' | 'csv';
  status: 'CANCELLED' | 'FAILED';
  configLog: ProcessingConfigSnapshotMeta;
  notes: string[];
}): NewDocumentOperationInput {
  return {
    sourceType: params.ext,
    documentFormat: params.ext === 'txt' ? 'TXT' : 'CSV',
    status: params.status,
    durationMs: 0,
    uniqueEntitiesDetected: 0,
    totalOccurrencesDetected: 0,
    totalOccurrencesSanitized: 0,
    excludedOccurrences: 0,
    requiresReviewOccurrences: 0,
    rejectedFalsePositives: 0,
    manualRedactionsCount: 0,
    categoryBreakdown: [],
    integrityStatus: params.status === 'CANCELLED' ? 'NOT_APPLICABLE' : 'FAILED',
    exportInitiated: false,
    configLog: params.configLog,
    notes: params.notes,
  };
}

export function buildTxtSanitizedAuditOperation(params: {
  txtData: TxtDocumentData;
  scanResult: DetectionEngineResult;
  sanitized: DocumentSanitizedTxtResult;
  manualSelectionsCount: number;
  configLog: ProcessingConfigSnapshotMeta;
  report?: DocumentIntegrityReport | null;
  errorMessage?: string;
}): NewDocumentOperationInput {
  const { txtData, scanResult, sanitized, manualSelectionsCount, configLog, report, errorMessage } =
    params;

  if (errorMessage) {
    return {
      sourceType: 'txt',
      documentFormat: 'TXT',
      status: 'FAILED',
      durationMs: sanitized.sanitizationResult.summary.durationMs,
      uniqueEntitiesDetected: scanResult.uniqueEntities,
      totalOccurrencesDetected: scanResult.totalOccurrences,
      totalOccurrencesSanitized: 0,
      excludedOccurrences: sanitized.excludedOccurrences,
      requiresReviewOccurrences: sanitized.requiresReviewOccurrences,
      rejectedFalsePositives: scanResult.rejectedCandidates.length,
      manualRedactionsCount: manualSelectionsCount,
      categoryBreakdown: [],
      integrityStatus: 'FAILED',
      exportInitiated: false,
      documentMetrics: {
        charCount: txtData.charCount,
        lineCount: txtData.lineCount,
      },
      configLog,
      notes: [errorMessage],
    };
  }

  const categoryBreakdown: AuditCategoryBreakdown[] =
    sanitized.sanitizationResult.summary.categoriesProcessed.map((cat) => ({
      category: cat.category,
      label: cat.label,
      detectedOccurrences: cat.occurrences,
      uniqueEntities: cat.uniqueCount,
      sanitizedOccurrences: cat.occurrences,
    }));

  return {
    sourceType: 'txt',
    documentFormat: 'TXT',
    status: report?.passed ? 'COMPLETED' : 'PARTIAL',
    durationMs: sanitized.sanitizationResult.summary.durationMs,
    uniqueEntitiesDetected: scanResult.uniqueEntities,
    totalOccurrencesDetected:
      scanResult.totalOccurrences + sanitized.sanitizationResult.summary.manualRedactionsCount,
    totalOccurrencesSanitized: sanitized.sanitizationResult.summary.totalSanitizedOccurrences,
    excludedOccurrences: sanitized.excludedOccurrences,
    requiresReviewOccurrences: sanitized.requiresReviewOccurrences,
    rejectedFalsePositives: scanResult.rejectedCandidates.length,
    manualRedactionsCount: sanitized.sanitizationResult.summary.manualRedactionsCount,
    categoryBreakdown,
    integrityStatus: report?.passed ? 'VERIFIED' : 'WARNING',
    exportInitiated: false,
    documentMetrics: {
      charCount: txtData.charCount,
      lineCount: txtData.lineCount,
    },
    configLog,
    notes: report?.warnings ?? [],
  };
}

export function summarizeCsvCategoryBreakdown(
  matches: ReadonlyArray<CsvCellEntityMatch>,
): AuditCategoryBreakdown[] {
  const categoryMap = new Map<string, AuditCategoryBreakdown>();
  for (const match of matches) {
    const isSanitized = match.selectionState === 'selected' ? 1 : 0;
    const existing = categoryMap.get(match.entity.entityType);
    if (existing) {
      existing.detectedOccurrences += 1;
      existing.sanitizedOccurrences += isSanitized;
    } else {
      categoryMap.set(match.entity.entityType, {
        category: match.entity.entityType,
        label: match.entity.entityLabel,
        detectedOccurrences: 1,
        uniqueEntities: 1,
        sanitizedOccurrences: isSanitized,
      });
    }
  }
  return Array.from(categoryMap.values());
}

export function buildCsvSanitizedAuditOperation(params: {
  csvData: CsvDocumentData;
  matches: ReadonlyArray<CsvCellEntityMatch>;
  sanitized: DocumentSanitizedCsvResult;
  report: DocumentIntegrityReport;
  configLog: ProcessingConfigSnapshotMeta;
}): NewDocumentOperationInput {
  const { csvData, matches, sanitized, report, configLog } = params;
  return {
    sourceType: 'csv',
    documentFormat: 'CSV',
    status: report.hasPartialIssues || !report.passed ? 'PARTIAL' : 'COMPLETED',
    durationMs: sanitized.durationMs,
    uniqueEntitiesDetected: sanitized.uniqueEntities,
    totalOccurrencesDetected: sanitized.totalDetectedOccurrences,
    totalOccurrencesSanitized: sanitized.sanitizedOccurrences,
    excludedOccurrences: sanitized.excludedOccurrences,
    requiresReviewOccurrences: sanitized.requiresReviewOccurrences,
    rejectedFalsePositives: 0,
    manualRedactionsCount: 0,
    categoryBreakdown: summarizeCsvCategoryBreakdown(matches),
    integrityStatus: report.passed ? 'VERIFIED' : 'WARNING',
    exportInitiated: false,
    documentMetrics: {
      rowCount: csvData.totalRows,
      columnCount: csvData.totalColumns,
      inspectedCellCount: sanitized.totalInspectedCells,
      sanitizedCellCount: sanitized.sanitizedCellCount,
      skippedRowCount: sanitized.skippedRowsCount,
      parserWarningsCount: csvData.parsingWarnings.length,
    },
    configLog,
    notes: [...csvData.parsingWarnings, ...report.warnings],
  };
}
