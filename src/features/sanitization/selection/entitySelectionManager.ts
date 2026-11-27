import type {
  DetectedEntity,
  DetectionEntityType,
} from '../../detection/types/detection.ts';
import type { EntitySelectionState } from '../types/redaction.ts';

export interface SelectionBuckets {
  selectedEntityIds: string[];
  excludedEntityIds: string[];
  requiresReviewEntityIds: string[];
}

export const EMPTY_SELECTION_BUCKETS: SelectionBuckets = {
  selectedEntityIds: [],
  excludedEntityIds: [],
  requiresReviewEntityIds: [],
};

export function entityRequiresReviewByDefault(entity: DetectedEntity): boolean {
  return (
    entity.validationStatus === 'HEURISTIC_CANDIDATE' ||
    entity.validationStatus === 'CONTEXTUAL_CANDIDATE' ||
    entity.validationStatus === 'UNVERIFIED'
  );
}

/**
 * Initializes entity selection buckets from Stage 5 detections.
 * Uncertain heuristic/contextual matches default to `requires_review` so they
 * are never silently sanitized without user review.
 */
export function initializeEntitySelections(
  entities: ReadonlyArray<DetectedEntity>,
): SelectionBuckets {
  const selectedEntityIds: string[] = [];
  const excludedEntityIds: string[] = [];
  const requiresReviewEntityIds: string[] = [];

  for (const entity of entities) {
    if (entity.validationStatus === 'REJECTED' || entity.validationStatus === 'CHECKSUM_INVALID') {
      continue;
    }
    if (entityRequiresReviewByDefault(entity)) {
      requiresReviewEntityIds.push(entity.id);
    } else {
      selectedEntityIds.push(entity.id);
    }
  }

  return {
    selectedEntityIds,
    excludedEntityIds,
    requiresReviewEntityIds,
  };
}

export function getEntitySelectionState(
  entity: DetectedEntity,
  buckets: SelectionBuckets,
): EntitySelectionState {
  if (entity.validationStatus === 'REJECTED' || entity.validationStatus === 'CHECKSUM_INVALID') {
    return 'invalid';
  }
  if (buckets.selectedEntityIds.includes(entity.id)) {
    return 'selected';
  }
  if (buckets.excludedEntityIds.includes(entity.id)) {
    return 'excluded';
  }
  if (buckets.requiresReviewEntityIds.includes(entity.id)) {
    return 'requires_review';
  }
  return 'excluded';
}

export function toggleEntitySelection(
  entity: DetectedEntity,
  buckets: SelectionBuckets,
): SelectionBuckets {
  const selectedSet = new Set(buckets.selectedEntityIds);
  const excludedSet = new Set(buckets.excludedEntityIds);
  const reviewSet = new Set(buckets.requiresReviewEntityIds);

  if (selectedSet.has(entity.id)) {
    selectedSet.delete(entity.id);
    excludedSet.add(entity.id);
  } else {
    excludedSet.delete(entity.id);
    reviewSet.delete(entity.id);
    selectedSet.add(entity.id);
  }

  return {
    selectedEntityIds: [...selectedSet],
    excludedEntityIds: [...excludedSet],
    requiresReviewEntityIds: [...reviewSet],
  };
}

export function setCategorySelection(
  entities: ReadonlyArray<DetectedEntity>,
  category: DetectionEntityType,
  shouldSelect: boolean,
  buckets: SelectionBuckets,
): SelectionBuckets {
  const selectedSet = new Set(buckets.selectedEntityIds);
  const excludedSet = new Set(buckets.excludedEntityIds);
  const reviewSet = new Set(buckets.requiresReviewEntityIds);

  for (const entity of entities) {
    if (entity.entityType !== category) {
      continue;
    }
    if (shouldSelect) {
      excludedSet.delete(entity.id);
      reviewSet.delete(entity.id);
      selectedSet.add(entity.id);
    } else {
      selectedSet.delete(entity.id);
      reviewSet.delete(entity.id);
      excludedSet.add(entity.id);
    }
  }

  return {
    selectedEntityIds: [...selectedSet],
    excludedEntityIds: [...excludedSet],
    requiresReviewEntityIds: [...reviewSet],
  };
}

export function selectAllEntities(
  entities: ReadonlyArray<DetectedEntity>,
): SelectionBuckets {
  return {
    selectedEntityIds: entities.map((e) => e.id),
    excludedEntityIds: [],
    requiresReviewEntityIds: [],
  };
}

export function excludeAllEntities(
  entities: ReadonlyArray<DetectedEntity>,
): SelectionBuckets {
  return {
    selectedEntityIds: [],
    excludedEntityIds: entities.map((e) => e.id),
    requiresReviewEntityIds: [],
  };
}

export function approveReviewEntities(
  buckets: SelectionBuckets,
): SelectionBuckets {
  const selectedSet = new Set([
    ...buckets.selectedEntityIds,
    ...buckets.requiresReviewEntityIds,
  ]);
  return {
    selectedEntityIds: [...selectedSet],
    excludedEntityIds: [...buckets.excludedEntityIds],
    requiresReviewEntityIds: [],
  };
}
