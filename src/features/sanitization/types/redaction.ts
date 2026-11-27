import type { DetectionEntityType } from '../../detection/types/detection.ts';

export type SanitizationMode = 'full_mask' | 'partial_mask' | 'pseudonymize';

export type SanitizationPresetId =
  | 'maximum_privacy'
  | 'shareable_text'
  | 'dataset_preparation';

export type SanitizationLifecycleState =
  | 'EMPTY'
  | 'INPUT_READY'
  | 'DETECTION_PENDING'
  | 'DETECTED'
  | 'REVIEW_REQUIRED'
  | 'READY_TO_SANITIZE'
  | 'SANITIZING'
  | 'SANITIZED'
  | 'NO_CHANGES'
  | 'STALE_RESULTS'
  | 'FAILED';

export type NoChangeReason =
  | 'no_pii_detected'
  | 'none_selected'
  | 'all_excluded'
  | 'requires_review_only';

export type EntitySelectionState =
  | 'selected'
  | 'excluded'
  | 'requires_review'
  | 'invalid';

export interface ManualRedactionSelection {
  id: string;
  startIndex: number;
  endIndex: number;
  matchedValue: string;
  label: string;
  source: 'selection' | 'custom_term';
}

export interface CustomTermRule {
  id: string;
  term: string;
  caseSensitive: boolean;
  wholeWord: boolean;
}

export interface EntityPartialPolicy {
  entityType: DetectionEntityType | 'manual';
  visiblePrefix: number;
  visibleSuffix: number;
  maskChar: '*' | 'X';
  preserveSeparators: boolean;
  hideDomain?: boolean;
  useFullMaskOverride?: boolean;
  minHiddenChars: number;
  description: string;
}

export type PartialMaskPolicyMap = Record<DetectionEntityType | 'manual', EntityPartialPolicy>;

export interface ReplacementOperation {
  operationId: string;
  sourceKind: 'detected' | 'manual';
  sourceId: string;
  entityType: DetectionEntityType | 'manual';
  entityLabel: string;
  startIndex: number;
  endIndex: number;
  originalLength: number;
  replacementText: string;
  outputStartIndex: number;
  outputEndIndex: number;
  modeUsed: SanitizationMode;
  policyNote: string;
  normalizedIdentityKey?: string;
}

export interface CategorySanitizationStat {
  category: DetectionEntityType | 'manual';
  label: string;
  occurrences: number;
  uniqueCount: number;
}

export interface SanitizationSummary {
  totalSelectedMatches: number;
  totalSanitizedOccurrences: number;
  uniqueEntitiesSanitized: number;
  excludedEntitiesCount: number;
  manualRedactionsCount: number;
  requiresReviewCount: number;
  categoriesProcessed: ReadonlyArray<CategorySanitizationStat>;
  mode: SanitizationMode;
  durationMs: number;
  status: 'SANITIZED' | 'NO_CHANGES' | 'FAILED';
  noChangeReason?: NoChangeReason;
}

export interface SanitizationResult {
  sanitizedText: string;
  operations: ReadonlyArray<ReplacementOperation>;
  summary: SanitizationSummary;
  warnings: ReadonlyArray<string>;
  error?: string;
}

export interface SanitizationConfigSnapshot {
  sourceTextSnapshot: string;
  presetId: SanitizationPresetId | null;
  mode: SanitizationMode;
  fullMaskToken: string;
  partialPolicies: PartialMaskPolicyMap;
  selectedEntityIds: ReadonlyArray<string>;
  excludedEntityIds: ReadonlyArray<string>;
  requiresReviewEntityIds: ReadonlyArray<string>;
  manualSelections: ReadonlyArray<ManualRedactionSelection>;
  customTerms: ReadonlyArray<CustomTermRule>;
}
