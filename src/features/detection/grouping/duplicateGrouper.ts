import type {
  CategoryCounts,
  DetectedEntity,
  DetectionEntityType,
  DuplicateGroup,
} from '../types/detection.ts';
import { createSafeDisplayValue } from '../validators/maskingPreview.ts';
import type { ResolvedCandidate } from '../overlap/overlapResolver.ts';

function buildLineStartOffsets(text: string): number[] {
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) {
      lineStarts.push(i + 1);
    }
  }
  return lineStarts;
}

function getLineAndColumn(
  lineStarts: ReadonlyArray<number>,
  offset: number,
): { lineNumber: number; columnStart: number } {
  let low = 0;
  let high = lineStarts.length - 1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    const lineStart = lineStarts[mid] ?? 0;
    const nextStart = lineStarts[mid + 1];

    if (offset >= lineStart && (nextStart === undefined || offset < nextStart)) {
      return {
        lineNumber: mid + 1,
        columnStart: offset - lineStart + 1,
      };
    }

    if (offset < lineStart) {
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }

  return { lineNumber: 1, columnStart: offset + 1 };
}

export interface GroupingResult {
  entities: DetectedEntity[];
  duplicateGroups: DuplicateGroup[];
  summaryByCategory: Partial<Record<DetectionEntityType, CategoryCounts>>;
  totalOccurrences: number;
  uniqueEntities: number;
}

/**
 * Groups resolved entities by category + normalized identity key, assigns exact
 * line/column coordinates, occurrence numbering, and category totals.
 */
export function groupDetectedEntities(
  sourceText: string,
  resolved: ReadonlyArray<ResolvedCandidate>,
): GroupingResult {
  const lineStarts = buildLineStartOffsets(sourceText);

  const groupMap = new Map<
    string,
    {
      entityType: DetectionEntityType;
      entityLabel: string;
      safeDisplayValue: string;
      indices: number[];
    }
  >();

  for (let i = 0; i < resolved.length; i += 1) {
    const item = resolved[i];
    if (!item) {
      continue;
    }
    const groupKey = `${item.entityType}:${item.normalizedIdentityKey}`;
    const existing = groupMap.get(groupKey);
    if (existing) {
      existing.indices.push(i);
    } else {
      groupMap.set(groupKey, {
        entityType: item.entityType,
        entityLabel: item.entityLabel,
        safeDisplayValue: createSafeDisplayValue(item.entityType, item.matchedValue),
        indices: [i],
      });
    }
  }

  const entities: DetectedEntity[] = resolved.map((item, idx) => {
    const groupKey = `${item.entityType}:${item.normalizedIdentityKey}`;
    const group = groupMap.get(groupKey);
    const occurrenceTotal = group ? group.indices.length : 1;
    const occurrencePos = group ? group.indices.indexOf(idx) + 1 : 1;
    const { lineNumber, columnStart } = getLineAndColumn(lineStarts, item.startIndex);

    return {
      id: `ent-${String(idx + 1).padStart(3, '0')}`,
      entityType: item.entityType,
      entityLabel: item.entityLabel,
      detectorSource: item.detectorSource,
      startIndex: item.startIndex,
      endIndex: item.endIndex,
      length: item.endIndex - item.startIndex,
      lineNumber,
      columnStart,
      matchedValue: item.matchedValue,
      safeDisplayValue: group?.safeDisplayValue ?? createSafeDisplayValue(item.entityType, item.matchedValue),
      validationStatus: item.validationStatus,
      confidenceCategory: item.confidenceCategory,
      normalizedIdentityKey: item.normalizedIdentityKey,
      occurrenceIndex: occurrencePos,
      occurrenceTotal,
      contextInformation: item.contextInformation,
      checksumDetail: item.checksumDetail,
      subCategoryDetail: item.subCategoryDetail,
      suppressedCandidates:
        item.suppressedCandidates.length > 0 ? item.suppressedCandidates : undefined,
    };
  });

  const duplicateGroups: DuplicateGroup[] = [];
  const summaryByCategory: Partial<Record<DetectionEntityType, CategoryCounts>> = {};

  for (const [groupKey, group] of groupMap.entries()) {
    const entityIds = group.indices
      .map((i) => entities[i]?.id)
      .filter((id): id is string => Boolean(id));

    duplicateGroups.push({
      groupKey,
      entityType: group.entityType,
      entityLabel: group.entityLabel,
      safeDisplayValue: group.safeDisplayValue,
      occurrenceCount: group.indices.length,
      entityIds,
    });

    const catEntry = summaryByCategory[group.entityType];
    if (catEntry) {
      catEntry.uniqueCount += 1;
      catEntry.totalCount += group.indices.length;
    } else {
      summaryByCategory[group.entityType] = {
        uniqueCount: 1,
        totalCount: group.indices.length,
      };
    }
  }

  return {
    entities,
    duplicateGroups,
    summaryByCategory,
    totalOccurrences: entities.length,
    uniqueEntities: duplicateGroups.length,
  };
}
