import type { DetectionEntityType } from '../../detection/types/detection.ts';
import type { PlannedOperationDraft } from './replacementPlanner.ts';
import type {
  CategorySanitizationStat,
  ReplacementOperation,
  SanitizationMode,
  SanitizationSummary,
} from '../types/redaction.ts';

export interface BuildSanitizedOutputParams {
  sourceText: string;
  plannedOperations: ReadonlyArray<PlannedOperationDraft>;
  mode: SanitizationMode;
  excludedEntitiesCount: number;
  requiresReviewCount: number;
  durationMs: number;
}

export interface BuiltOutputResult {
  sanitizedText: string;
  operations: ReplacementOperation[];
  summary: SanitizationSummary;
}

/**
 * Constructs sanitized output in a single forward pass using strictly validated
 * original-source offsets, preserving all unmatched text, whitespace, punctuation,
 * line breaks, and Unicode sequences verbatim.
 */
export function buildSanitizedOutput(params: BuildSanitizedOutputParams): BuiltOutputResult {
  const {
    sourceText,
    plannedOperations,
    mode,
    excludedEntitiesCount,
    requiresReviewCount,
    durationMs,
  } = params;

  const chunks: string[] = [];
  const finalOperations: ReplacementOperation[] = [];
  let sourceCursor = 0;
  let outputCursor = 0;

  const uniqueOverall = new Set<string>();
  const categoryStatsMap = new Map<
    DetectionEntityType | 'manual',
    { label: string; occurrences: number; uniqueKeys: Set<string> }
  >();
  let manualRedactionsCount = 0;

  for (let i = 0; i < plannedOperations.length; i += 1) {
    const op = plannedOperations[i];
    if (!op) {
      continue;
    }

    if (op.startIndex < sourceCursor || op.endIndex > sourceText.length) {
      throw new Error(
        `Non-monotonic or out-of-bounds replacement span [${op.startIndex}..${op.endIndex}].`,
      );
    }

    if (op.startIndex > sourceCursor) {
      const preservedSegment = sourceText.slice(sourceCursor, op.startIndex);
      chunks.push(preservedSegment);
      outputCursor += preservedSegment.length;
    }

    const outputStartIndex = outputCursor;
    chunks.push(op.replacementText);
    outputCursor += op.replacementText.length;
    const outputEndIndex = outputCursor;
    sourceCursor = op.endIndex;

    finalOperations.push({
      ...op,
      operationId: `op-${String(i + 1).padStart(3, '0')}`,
      outputStartIndex,
      outputEndIndex,
    });

    if (op.sourceKind === 'manual') {
      manualRedactionsCount += 1;
    }

    const identity = `${op.entityType}:${op.normalizedIdentityKey ?? op.sourceId}`;
    uniqueOverall.add(identity);

    const catEntry = categoryStatsMap.get(op.entityType);
    if (catEntry) {
      catEntry.occurrences += 1;
      catEntry.uniqueKeys.add(identity);
    } else {
      categoryStatsMap.set(op.entityType, {
        label: op.sourceKind === 'manual' ? 'Manual Redaction' : op.entityLabel,
        occurrences: 1,
        uniqueKeys: new Set([identity]),
      });
    }
  }

  if (sourceCursor < sourceText.length) {
    chunks.push(sourceText.slice(sourceCursor));
  }

  const categoriesProcessed: CategorySanitizationStat[] = [];
  for (const [category, stat] of categoryStatsMap.entries()) {
    categoriesProcessed.push({
      category,
      label: stat.label,
      occurrences: stat.occurrences,
      uniqueCount: stat.uniqueKeys.size,
    });
  }

  return {
    sanitizedText: chunks.join(''),
    operations: finalOperations,
    summary: {
      totalSelectedMatches: finalOperations.length,
      totalSanitizedOccurrences: finalOperations.length,
      uniqueEntitiesSanitized: uniqueOverall.size,
      excludedEntitiesCount,
      manualRedactionsCount,
      requiresReviewCount,
      categoriesProcessed,
      mode,
      durationMs,
      status: 'SANITIZED',
    },
  };
}
