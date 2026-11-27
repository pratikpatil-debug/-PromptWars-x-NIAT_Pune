import type { DetectedEntity } from '../../detection/types/detection.ts';
import { DEFAULT_FULL_MASK_TOKEN } from '../modes/fullMaskEngine.ts';
import type { PlaceholderRegistry } from '../placeholders/placeholderRegistry.ts';
import { cloneDefaultPartialPolicies } from '../policies/maskingPolicyRegistry.ts';
import { buildSanitizedOutput } from './outputBuilder.ts';
import { planReplacements } from './replacementPlanner.ts';
import type {
  ManualRedactionSelection,
  PartialMaskPolicyMap,
  SanitizationMode,
  SanitizationPresetId,
  SanitizationResult,
} from '../types/redaction.ts';

export interface SanitizationPresetConfig {
  id: SanitizationPresetId;
  title: string;
  description: string;
  mode: SanitizationMode;
  hideEmailAndUpiDomains: boolean;
  disclaimer: string;
}

export const SANITIZATION_PRESETS: ReadonlyArray<SanitizationPresetConfig> = [
  {
    id: 'maximum_privacy',
    title: 'Maximum Privacy',
    description: 'Full Mask ([REDACTED]) across all selected detections with minimal exposure.',
    mode: 'full_mask',
    hideEmailAndUpiDomains: true,
    disclaimer: 'Convenience preset — always review excluded and heuristic entities before sharing.',
  },
  {
    id: 'shareable_text',
    title: 'Shareable Text',
    description: 'Entity-specific Partial Mask keeping permitted trailing digits or structure.',
    mode: 'partial_mask',
    hideEmailAndUpiDomains: false,
    disclaimer: 'Retaining suffixes or domains can expose partial context; adjust policies as needed.',
  },
  {
    id: 'dataset_preparation',
    title: 'Dataset Preparation',
    description: 'Consistent Pseudonymization assigning stable category placeholders per operation.',
    mode: 'pseudonymize',
    hideEmailAndUpiDomains: false,
    disclaimer:
      'Pseudonymization reduces direct identification within this session but is not irreversible anonymization.',
  },
];

export interface SanitizeTextInput {
  sourceText: string;
  detectedEntities: ReadonlyArray<DetectedEntity>;
  selectedEntityIds: ReadonlyArray<string>;
  excludedEntityIds?: ReadonlyArray<string>;
  requiresReviewEntityIds?: ReadonlyArray<string>;
  manualSelections?: ReadonlyArray<ManualRedactionSelection>;
  mode: SanitizationMode;
  fullMaskToken?: string;
  partialPolicies?: PartialMaskPolicyMap;
  placeholderRegistry?: PlaceholderRegistry;
}

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/**
 * Pure client-side sanitization engine transforming original text using Stage 5
 * detection spans and manual selections without modifying the original input.
 */
export function sanitizeText(input: SanitizeTextInput): SanitizationResult {
  const startedAt = nowMs();
    const {
      sourceText,
      detectedEntities,
      selectedEntityIds,
      excludedEntityIds = [],
      requiresReviewEntityIds = [],
      manualSelections = [],
      mode,
      fullMaskToken = DEFAULT_FULL_MASK_TOKEN,
      partialPolicies = cloneDefaultPartialPolicies(),
      placeholderRegistry,
    } = input;

  try {
    if (typeof sourceText !== 'string' || sourceText.length === 0) {
      return {
        sanitizedText: '',
        operations: [],
        warnings: ['No source text provided for sanitization.'],
        summary: {
          totalSelectedMatches: 0,
          totalSanitizedOccurrences: 0,
          uniqueEntitiesSanitized: 0,
          excludedEntitiesCount: excludedEntityIds.length,
          manualRedactionsCount: 0,
          requiresReviewCount: requiresReviewEntityIds.length,
          categoriesProcessed: [],
          mode,
          durationMs: 0,
          status: 'FAILED',
        },
        error: 'Cannot sanitize empty input.',
      };
    }

    const plan = planReplacements({
      sourceText,
      detectedEntities,
      selectedEntityIds,
      manualSelections,
      mode,
      fullMaskToken,
      partialPolicies,
      placeholderRegistry,
    });

    if (plan.operations.length === 0) {
      const onlyReviewCandidates =
        detectedEntities.length > 0 &&
        requiresReviewEntityIds.length === detectedEntities.length &&
        excludedEntityIds.length === 0;
      const allExcluded =
        detectedEntities.length > 0 && excludedEntityIds.length >= detectedEntities.length;
      const noChangeReason =
        detectedEntities.length === 0
          ? 'no_pii_detected'
          : onlyReviewCandidates
            ? 'requires_review_only'
            : allExcluded
              ? 'all_excluded'
              : 'none_selected';

      const noChangeMessage =
        noChangeReason === 'no_pii_detected'
          ? 'No sensitive information detected — output unchanged.'
          : noChangeReason === 'requires_review_only'
            ? 'Detected items are heuristic/contextual candidates requiring review — output unchanged. Approve items in the table or add manual redactions to transform them.'
            : noChangeReason === 'all_excluded'
              ? 'All detected entities were excluded — output unchanged. Re-select entities to redact before sanitizing.'
              : 'No detected entities or manual redactions were selected — output unchanged.';

      return {
        sanitizedText: sourceText,
        operations: [],
        warnings: [noChangeMessage],
        summary: {
          totalSelectedMatches: 0,
          totalSanitizedOccurrences: 0,
          uniqueEntitiesSanitized: 0,
          excludedEntitiesCount: excludedEntityIds.length,
          manualRedactionsCount: 0,
          requiresReviewCount: requiresReviewEntityIds.length,
          categoriesProcessed: [],
          mode,
          durationMs: Math.round((nowMs() - startedAt) * 100) / 100,
          status: 'NO_CHANGES',
          noChangeReason,
        },
      };
    }

    const durationMs = Math.round((nowMs() - startedAt) * 100) / 100;
    const built = buildSanitizedOutput({
      sourceText,
      plannedOperations: plan.operations,
      mode,
      excludedEntitiesCount: excludedEntityIds.length,
      requiresReviewCount: requiresReviewEntityIds.length,
      durationMs,
    });

    if (
      sourceText.length > 0 &&
      built.sanitizedText.length === 0 &&
      plan.operations.some((op) => op.replacementText.length > 0)
    ) {
      throw new Error('Unexpected empty output encountered after applying replacement operations.');
    }

    return {
      sanitizedText: built.sanitizedText,
      operations: built.operations,
      summary: built.summary,
      warnings: plan.warnings,
    };
  } catch (error) {
    const safeMessage =
      error instanceof Error ? error.message : 'Sanitization failed due to an invalid configuration.';
    return {
      sanitizedText: '',
      operations: [],
      warnings: [],
      summary: {
        totalSelectedMatches: 0,
        totalSanitizedOccurrences: 0,
        uniqueEntitiesSanitized: 0,
        excludedEntitiesCount: excludedEntityIds.length,
        manualRedactionsCount: 0,
        requiresReviewCount: requiresReviewEntityIds.length,
        categoriesProcessed: [],
        mode,
        durationMs: Math.round((nowMs() - startedAt) * 100) / 100,
        status: 'FAILED',
      },
      error: safeMessage,
    };
  }
}
