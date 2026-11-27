import type {
  DetectionEntityType,
  DetectionValidationStatus,
} from '../../detection/types/detection.ts';
import type { CsvCellEntityMatch } from '../../documents/types/document.ts';
import type {
  EntitySelectionState,
  ReplacementOperation,
  SanitizationMode,
} from '../../sanitization/types/redaction.ts';

export type ComparisonViewMode = 'side_by_side' | 'inline' | 'summary';

export type ComparisonGranularity = 'entity_aware' | 'character' | 'word' | 'line';

export type DiffChangeKind =
  | 'replaced'
  | 'removed'
  | 'added'
  | 'unchanged'
  | 'excluded'
  | 'requires_review'
  | 'skipped';

export type DiffFilterKind =
  | 'all'
  | 'replaced'
  | 'removed'
  | 'added'
  | 'unchanged'
  | 'excluded'
  | 'skipped';

export type EntityCategoryFilter = 'all' | DetectionEntityType | 'manual';

export type CsvCellComparisonFilter =
  | 'all'
  | 'changed'
  | 'unchanged'
  | 'sanitized_entities'
  | 'requires_attention'
  | 'excluded';

export interface CharWordSpan {
  kind: 'unchanged' | 'removed' | 'added' | 'replaced';
  text: string;
}

export interface CharacterWordDiffPair {
  operationId: string;
  charOriginal: ReadonlyArray<CharWordSpan>;
  charSanitized: ReadonlyArray<CharWordSpan>;
  wordOriginal: ReadonlyArray<CharWordSpan>;
  wordSanitized: ReadonlyArray<CharWordSpan>;
  fallbackReason?: string;
}

export interface TextDiffSegment {
  id: string;
  kind: DiffChangeKind;
  originalText: string;
  sanitizedText: string;
  originalStart: number;
  originalEnd: number;
  sanitizedStart: number;
  sanitizedEnd: number;
  lineNumber: number;
  sanitizedLineNumber: number;
  entityId?: string;
  entityType?: DetectionEntityType | 'manual';
  entityLabel?: string;
  validationStatus?: DetectionValidationStatus | 'manual';
  modeUsed?: SanitizationMode;
  selectionState?: EntitySelectionState;
  maskedContextPreview?: string;
}

export interface LineDiffRow {
  id: string;
  originalLineNumber: number | null;
  sanitizedLineNumber: number | null;
  kind: 'unchanged' | 'replaced' | 'removed' | 'added';
  originalLine: string;
  sanitizedLine: string;
  operationsOnLine: ReadonlyArray<ReplacementOperation>;
}

export interface ComparisonCategorySummary {
  category: DetectionEntityType | 'manual';
  label: string;
  occurrences: number;
  uniqueCount: number;
}

export interface TextComparisonSummary {
  totalDetectedOccurrences: number;
  totalSanitizedOccurrences: number;
  uniqueEntities: number;
  excludedCount: number;
  requiresReviewCount: number;
  manualCount: number;
  changedLinesCount: number;
  unchangedLinesCount: number;
  removedTokensCount: number;
  addedTokensCount: number;
  categoriesAffected: ReadonlyArray<ComparisonCategorySummary>;
  modeUsed: SanitizationMode;
  detailedDiffSkippedDueToSize: boolean;
  sizeWarning?: string;
}

export interface TextComparisonResult {
  sourceKind: 'raw_text' | 'txt';
  segments: ReadonlyArray<TextDiffSegment>;
  navigableChanges: ReadonlyArray<TextDiffSegment>;
  lineRows: ReadonlyArray<LineDiffRow>;
  granularDiffByOpId: Readonly<Record<string, CharacterWordDiffPair>>;
  summary: TextComparisonSummary;
}

export interface CsvCellComparisonRecord {
  cellKey: string;
  isHeader: boolean;
  rowIndex: number;
  rowNumber: number;
  columnIndex: number;
  columnDisplayName: string;
  cellReference: string;
  kind: 'changed' | 'unchanged' | 'excluded_entities' | 'requires_attention' | 'malformed_skipped';
  originalValue: string;
  sanitizedValue: string;
  sanitizedEntityCount: number;
  excludedEntityCount: number;
  requiresReviewCount: number;
  replacementTokens: ReadonlyArray<string>;
  entityTypesPresent: ReadonlyArray<DetectionEntityType>;
  primaryMatch?: CsvCellEntityMatch;
}

export interface CsvComparisonResult {
  cells: ReadonlyArray<CsvCellComparisonRecord>;
  changedCellsCount: number;
  unchangedCellsCount: number;
  sanitizedEntityCellsCount: number;
  excludedEntityCellsCount: number;
  attentionCellsCount: number;
  malformedSkippedRowsCount: number;
  headerChangedCount: number;
  totalDetectedOccurrences: number;
  totalSanitizedOccurrences: number;
  uniqueEntities: number;
  modeUsed: SanitizationMode;
  structuralNotes: ReadonlyArray<string>;
}
