import type { DetectedEntity } from '../../detection/types/detection.ts';
import type { PlaceholderRegistry } from '../placeholders/placeholderRegistry.ts';
import type { ManualRedactionSelection } from '../types/redaction.ts';

/**
 * Produces a deterministic placeholder within one sanitization session using
 * Stage 5's validated normalizedIdentityKey when available and safe.
 */
export function resolveEntityPseudonym(
  registry: PlaceholderRegistry,
  entity: DetectedEntity,
): string {
  // Only merge formatting/case variants when Stage 5 normalization explicitly supports equivalence;
  // uncertain heuristic items (address, person_name) keep strict trimmed exact match keys unless identical.
  const canonicalKey =
    entity.validationStatus === 'HEURISTIC_CANDIDATE'
      ? entity.matchedValue.trim()
      : entity.normalizedIdentityKey;

  return registry.getOrCreatePlaceholder(entity.entityType, canonicalKey);
}

export function resolveManualPseudonym(
  registry: PlaceholderRegistry,
  manualItem: ManualRedactionSelection,
): string {
  const canonicalKey = manualItem.matchedValue.trim();
  return registry.getOrCreatePlaceholder('manual', canonicalKey);
}
