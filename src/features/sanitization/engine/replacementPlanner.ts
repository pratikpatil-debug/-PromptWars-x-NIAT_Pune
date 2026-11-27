import type { DetectedEntity } from '../../detection/types/detection.ts';
import { applyFullMask, validateFullMaskToken } from '../modes/fullMaskEngine.ts';
import { applyPartialMask } from '../modes/partialMaskEngine.ts';
import {
  resolveEntityPseudonym,
  resolveManualPseudonym,
} from '../modes/pseudonymizationEngine.ts';
import {
  createPlaceholderRegistry,
  type PlaceholderRegistry,
} from '../placeholders/placeholderRegistry.ts';
import type {
  ManualRedactionSelection,
  PartialMaskPolicyMap,
  ReplacementOperation,
  SanitizationMode,
} from '../types/redaction.ts';

export interface ReplacementPlanInput {
  sourceText: string;
  detectedEntities: ReadonlyArray<DetectedEntity>;
  selectedEntityIds: ReadonlyArray<string>;
  manualSelections: ReadonlyArray<ManualRedactionSelection>;
  mode: SanitizationMode;
  fullMaskToken: string;
  partialPolicies: PartialMaskPolicyMap;
  placeholderRegistry?: PlaceholderRegistry;
}

export interface PlannedOperationDraft {
  sourceKind: 'detected' | 'manual';
  sourceId: string;
  entityType: DetectedEntity['entityType'] | 'manual';
  entityLabel: string;
  startIndex: number;
  endIndex: number;
  originalLength: number;
  replacementText: string;
  modeUsed: SanitizationMode;
  policyNote: string;
  normalizedIdentityKey?: string;
}

export interface ReplacementPlanResult {
  operations: PlannedOperationDraft[];
  uniquePseudonymsCount: number;
  warnings: string[];
}

function validateSpanRange(
  sourceText: string,
  startIndex: number,
  endIndex: number,
  expectedText: string | undefined,
  label: string,
): void {
  if (
    !Number.isInteger(startIndex) ||
    !Number.isInteger(endIndex) ||
    startIndex < 0 ||
    endIndex > sourceText.length ||
    startIndex >= endIndex
  ) {
    throw new Error(`Invalid character range [${startIndex}..${endIndex}] for ${label}.`);
  }

  if (expectedText !== undefined) {
    const actualSlice = sourceText.slice(startIndex, endIndex);
    if (actualSlice !== expectedText) {
      throw new Error(
        `Stale span detected for ${label} at [${startIndex}..${endIndex}]; source text no longer matches.`,
      );
    }
  }
}

/**
 * Generates validated, non-overlapping replacement operations strictly from original
 * source UTF-16 positions without mutating the source text.
 */
export function planReplacements(input: ReplacementPlanInput): ReplacementPlanResult {
  const {
    sourceText,
    detectedEntities,
    selectedEntityIds,
    manualSelections,
    mode,
    fullMaskToken,
    partialPolicies,
  } = input;

  const fullMaskValidation = validateFullMaskToken(fullMaskToken);
  if (!fullMaskValidation.valid) {
    throw new Error(fullMaskValidation.error ?? 'Invalid Full Mask token.');
  }
  const validatedToken = fullMaskValidation.token;

  const selectedSet = new Set(selectedEntityIds);
  const warnings: string[] = [];

  type CandidateItem =
    | {
        kind: 'detected';
        startIndex: number;
        endIndex: number;
        entity: DetectedEntity;
      }
    | {
        kind: 'manual';
        startIndex: number;
        endIndex: number;
        manual: ManualRedactionSelection;
      };

  const candidates: CandidateItem[] = [];

  for (const entity of detectedEntities) {
    if (!selectedSet.has(entity.id)) {
      continue;
    }
    validateSpanRange(
      sourceText,
      entity.startIndex,
      entity.endIndex,
      entity.matchedValue,
      entity.entityLabel,
    );
    candidates.push({
      kind: 'detected',
      startIndex: entity.startIndex,
      endIndex: entity.endIndex,
      entity,
    });
  }

  for (const manualItem of manualSelections) {
    validateSpanRange(
      sourceText,
      manualItem.startIndex,
      manualItem.endIndex,
      manualItem.matchedValue,
      manualItem.label,
    );
    candidates.push({
      kind: 'manual',
      startIndex: manualItem.startIndex,
      endIndex: manualItem.endIndex,
      manual: manualItem,
    });
  }

  // Sort deterministically: startIndex ascending, detected entities preferred on exact start tie, longer span next
  candidates.sort((a, b) => {
    if (a.startIndex !== b.startIndex) {
      return a.startIndex - b.startIndex;
    }
    if (a.kind !== b.kind) {
      return a.kind === 'detected' ? -1 : 1;
    }
    return b.endIndex - a.endIndex;
  });

  // Resolve overlaps deterministically so no span is ever replaced twice
  const nonOverlapping: CandidateItem[] = [];
  for (const item of candidates) {
    const overlappingIdx = nonOverlapping.findIndex(
      (kept) => item.startIndex < kept.endIndex && kept.startIndex < item.endIndex,
    );
    if (overlappingIdx === -1) {
      nonOverlapping.push(item);
    } else {
      const existing = nonOverlapping[overlappingIdx];
      // Selected detected entities beat manual selections if overlapping; otherwise earlier/longer wins
      if (existing?.kind === 'manual' && item.kind === 'detected') {
        nonOverlapping[overlappingIdx] = item;
        warnings.push(
          `Manual selection overlapping detected ${item.entity.entityLabel} at [${item.startIndex}..${item.endIndex}] was superseded by the detected match.`,
        );
      } else {
        warnings.push(
          `Skipped overlapping replacement candidate at [${item.startIndex}..${item.endIndex}].`,
        );
      }
    }
  }

  // Ephemeral pseudonym registry: share across document cells when supplied, or isolate per call
  const registry = input.placeholderRegistry ?? createPlaceholderRegistry();
  const operations: PlannedOperationDraft[] = [];

  for (const item of nonOverlapping) {
    if (item.kind === 'detected') {
      const { entity } = item;
      let replacementText: string;
      let policyNote: string;

      if (mode === 'full_mask') {
        replacementText = applyFullMask(validatedToken);
        policyNote = `Full Mask (${validatedToken})`;
      } else if (mode === 'partial_mask') {
        const policy = partialPolicies[entity.entityType];
        replacementText = applyPartialMask(
          entity.entityType,
          entity.matchedValue,
          policy,
          validatedToken,
        );
        policyNote = policy?.useFullMaskOverride
          ? `Partial Mode -> Full Mask fallback (${validatedToken})`
          : `Entity Partial Policy (${entity.entityLabel})`;
      } else {
        replacementText = resolveEntityPseudonym(registry, entity);
        policyNote = `Consistent Pseudonym (${entity.entityType} namespace)`;
      }

      operations.push({
        sourceKind: 'detected',
        sourceId: entity.id,
        entityType: entity.entityType,
        entityLabel: entity.entityLabel,
        startIndex: entity.startIndex,
        endIndex: entity.endIndex,
        originalLength: entity.endIndex - entity.startIndex,
        replacementText,
        modeUsed: mode,
        policyNote,
        normalizedIdentityKey: entity.normalizedIdentityKey,
      });
    } else {
      const { manual } = item;
      let replacementText: string;
      let policyNote: string;

      if (mode === 'full_mask') {
        replacementText = applyFullMask(validatedToken);
        policyNote = `Manual Full Mask (${validatedToken})`;
      } else if (mode === 'partial_mask') {
        const manualPolicy = partialPolicies.manual;
        replacementText = applyPartialMask(
          'manual',
          manual.matchedValue,
          manualPolicy,
          validatedToken,
        );
        policyNote = `Manual Partial Policy (${manualPolicy?.useFullMaskOverride ? validatedToken : 'Partial'})`;
      } else {
        replacementText = resolveManualPseudonym(registry, manual);
        policyNote = 'Manual Pseudonym (MANUAL namespace)';
      }

      operations.push({
        sourceKind: 'manual',
        sourceId: manual.id,
        entityType: 'manual',
        entityLabel: manual.label,
        startIndex: manual.startIndex,
        endIndex: manual.endIndex,
        originalLength: manual.endIndex - manual.startIndex,
        replacementText,
        modeUsed: mode,
        policyNote,
        normalizedIdentityKey: manual.matchedValue.trim(),
      });
    }
  }

  return {
    operations,
    uniquePseudonymsCount: registry.getAssignedCount(),
    warnings,
  };
}

export type { ReplacementOperation };
