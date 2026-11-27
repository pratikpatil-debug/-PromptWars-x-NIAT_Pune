import { formatLocalTimeLabel } from '../audit/storage/auditRetentionStore.ts';
import type {
  AuditCategoryBreakdown,
  AuditOperationStatus,
  ProcessingConfigSnapshotMeta,
  UnifiedAuditOperation,
} from '../audit/types/audit.ts';
import type {
  AdvancedEntityType,
  DetectionEngineResult,
  DetectionPreset,
} from '../detection/types/detection.ts';
import { findCustomTermSelections } from '../sanitization/manual-redaction/manualRedactionManager.ts';
import type {
  CustomTermRule,
  ManualRedactionSelection,
  SanitizationMode,
  SanitizationPresetId,
  SanitizationResult,
} from '../sanitization/types/redaction.ts';

export function mergeManualSelections(
  sourceText: string,
  manualList: ReadonlyArray<ManualRedactionSelection>,
  rules: ReadonlyArray<CustomTermRule>,
): ReadonlyArray<ManualRedactionSelection> {
  const customTermMatches = findCustomTermSelections(sourceText, rules);
  const merged = [...manualList];

  for (const termMatch of customTermMatches) {
    const overlaps = merged.some(
      (existing) =>
        termMatch.startIndex < existing.endIndex && existing.startIndex < termMatch.endIndex,
    );
    if (!overlaps) {
      merged.push(termMatch);
    }
  }

  return merged;
}

export function sameCategorySet(
  a: ReadonlyArray<AdvancedEntityType>,
  b: ReadonlyArray<AdvancedEntityType>,
): boolean {
  if (a.length !== b.length) {
    return false;
  }
  const setA = new Set(a);
  return b.every((item) => setA.has(item));
}

export function formatSessionTimestamp(date: Date = new Date()): string {
  return formatLocalTimeLabel(date);
}

export function buildRawTextConfigLog(params: {
  detectionPreset: DetectionPreset;
  enabledAdvancedCategories: ReadonlyArray<AdvancedEntityType>;
  selectedMode: SanitizationMode;
  sanitizationPreset: SanitizationPresetId | null;
}): ProcessingConfigSnapshotMeta {
  const { detectionPreset, enabledAdvancedCategories, selectedMode, sanitizationPreset } = params;
  return {
    detectionPreset,
    enabledAdvancedCategoriesCount:
      detectionPreset === 'advanced_india' ? enabledAdvancedCategories.length : 0,
    enabledCategories:
      detectionPreset === 'advanced_india' ? [...enabledAdvancedCategories] : [],
    sanitizationMode: selectedMode,
    sanitizationPresetUsed: sanitizationPreset,
  };
}

export function buildStaleScanErrorResult(params: {
  selectedMode: SanitizationMode;
  excludedCount: number;
  requiresReviewCount: number;
}): SanitizationResult {
  return {
    sanitizedText: '',
    operations: [],
    warnings: ['Detection results are stale. Click Scan Text before sanitizing.'],
    summary: {
      totalSelectedMatches: 0,
      totalSanitizedOccurrences: 0,
      uniqueEntitiesSanitized: 0,
      excludedEntitiesCount: params.excludedCount,
      manualRedactionsCount: 0,
      requiresReviewCount: params.requiresReviewCount,
      categoriesProcessed: [],
      mode: params.selectedMode,
      durationMs: 0,
      status: 'FAILED',
    },
    error: 'Detection results are stale. Re-run Scan Text before sanitizing.',
  };
}

export type NewRawTextOperationInput = Omit<
  UnifiedAuditOperation,
  'operationId' | 'timestampIso' | 'localDateKey' | 'localTimeLabel'
>;

export function buildRawTextOperationRecord(params: {
  detectedScan: DetectionEngineResult | null;
  result: SanitizationResult;
  configLog: ProcessingConfigSnapshotMeta;
}): NewRawTextOperationInput {
  const { detectedScan, result, configLog } = params;
  const status: AuditOperationStatus = result.error ? 'FAILED' : 'COMPLETED';
  const categoryBreakdown: AuditCategoryBreakdown[] =
    result.summary.status === 'SANITIZED' && !result.error
      ? result.summary.categoriesProcessed.map((cat) => ({
          category: cat.category,
          label: cat.label,
          detectedOccurrences: cat.occurrences,
          uniqueEntities: cat.uniqueCount,
          sanitizedOccurrences: cat.occurrences,
        }))
      : [];

  return {
    sourceType: 'raw_text',
    documentFormat: 'TEXT',
    status,
    durationMs: result.summary.durationMs,
    uniqueEntitiesDetected:
      result.summary.status === 'SANITIZED'
        ? (detectedScan?.uniqueEntities ?? result.summary.uniqueEntitiesSanitized)
        : (detectedScan?.uniqueEntities ?? 0),
    totalOccurrencesDetected:
      result.summary.status === 'SANITIZED'
        ? (detectedScan?.totalOccurrences ?? 0) + result.summary.manualRedactionsCount
        : (detectedScan?.totalOccurrences ?? 0),
    totalOccurrencesSanitized:
      result.summary.status === 'SANITIZED' && !result.error
        ? result.summary.totalSanitizedOccurrences
        : 0,
    excludedOccurrences: result.summary.excludedEntitiesCount,
    requiresReviewOccurrences: result.summary.requiresReviewCount,
    rejectedFalsePositives: detectedScan?.rejectedCandidates.length ?? 0,
    manualRedactionsCount:
      result.summary.status === 'SANITIZED' && !result.error
        ? result.summary.manualRedactionsCount
        : 0,
    categoryBreakdown,
    integrityStatus: result.error ? 'FAILED' : 'VERIFIED',
    exportInitiated: false,
    configLog,
    notes: result.error ? [result.error] : result.warnings,
  };
}
