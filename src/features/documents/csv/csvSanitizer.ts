import { detectPii } from '../../detection/engine/detectPii.ts';
import type { DetectedEntity, DetectionOptions } from '../../detection/types/detection.ts';
import { sanitizeText } from '../../sanitization/engine/sanitizationEngine.ts';
import { createPlaceholderRegistry } from '../../sanitization/placeholders/placeholderRegistry.ts';
import { entityRequiresReviewByDefault } from '../../sanitization/selection/entitySelectionManager.ts';
import type {
  EntitySelectionState,
  PartialMaskPolicyMap,
  SanitizationMode,
} from '../../sanitization/types/redaction.ts';
import type {
  CsvCellEntityMatch,
  CsvDocumentData,
  CsvRowIssue,
  CsvScanResult,
  DocumentSanitizedCsvResult,
} from '../types/document.ts';

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function getIdentityKey(entity: DetectedEntity): string {
  const canonical =
    entity.validationStatus === 'HEURISTIC_CANDIDATE'
      ? entity.matchedValue.trim()
      : entity.normalizedIdentityKey;
  return `${entity.entityType}:${canonical}`;
}

/**
 * Runs the real Stage 5 detection engine cell-by-cell across selected CSV columns
 * (and optionally header cells), preserving cell-local character offsets alongside
 * separate document row/column coordinates.
 */
export async function scanCsvDocumentAsync(
  csvData: CsvDocumentData,
  detectionOptions: DetectionOptions,
  signal?: AbortSignal,
): Promise<CsvScanResult> {
  if (signal?.aborted) {
    throw new DOMException('CSV scan was cancelled.', 'AbortError');
  }

  const startedAt = nowMs();
  const matches: CsvCellEntityMatch[] = [];
  const uniqueIdentities = new Set<string>();
  const malformedSet = new Set(csvData.malformedRowIndices);

  const selectedColumns = new Set(
    csvData.columns.filter((col) => col.selectedForScan).map((col) => col.columnIndex),
  );
  const columnMap = new Map(csvData.columns.map((col) => [col.columnIndex, col]));

  let totalInspectedCells = 0;
  let requiresReviewCount = 0;

  // 1. Optional Header Scanning (disabled by default)
  if (csvData.hasHeaderRow && csvData.scanHeadersEnabled) {
    for (let colIdx = 0; colIdx < csvData.headerCells.length; colIdx += 1) {
      if (!selectedColumns.has(colIdx)) {
        continue;
      }
      if (signal?.aborted) {
        throw new DOMException('CSV scan was cancelled.', 'AbortError');
      }

      const cellValue = csvData.headerCells[colIdx] ?? '';
      if (cellValue.trim().length === 0) {
        continue;
      }

      totalInspectedCells += 1;
      const colInfo = columnMap.get(colIdx);
      const colLabel = colInfo?.displayName ?? `Col ${colIdx + 1}`;
      const det = detectPii(cellValue, detectionOptions);

      for (let i = 0; i < det.entities.length; i += 1) {
        const entity = det.entities[i];
        if (!entity) {
          continue;
        }
        const initialSelection: EntitySelectionState =
          entity.validationStatus === 'REJECTED' || entity.validationStatus === 'CHECKSUM_INVALID'
            ? 'invalid'
            : entityRequiresReviewByDefault(entity)
              ? 'requires_review'
              : 'selected';

        if (initialSelection === 'requires_review') {
          requiresReviewCount += 1;
        }
        uniqueIdentities.add(getIdentityKey(entity));

        matches.push({
          id: `csv-h-${colIdx}-${entity.id}-${i}`,
          entity: {
            ...entity,
            id: `csv-h-${colIdx}-${entity.id}-${i}`,
          },
          isHeaderCell: true,
          rowIndex: -1,
          rowNumber: 0,
          columnIndex: colIdx,
          columnDisplayName: colLabel,
          cellReference: `Header · ${colLabel}`,
          selectionState: initialSelection,
        });
      }
    }
  }

  // 2. Data Cell Scanning (row by row, respecting selected columns)
  for (let rowIdx = 0; rowIdx < csvData.rows.length; rowIdx += 1) {
    if (signal?.aborted) {
      throw new DOMException('CSV scan was cancelled.', 'AbortError');
    }
    if (malformedSet.has(rowIdx)) {
      continue;
    }

    const row = csvData.rows[rowIdx] ?? [];
    const displayRowNum = csvData.hasHeaderRow ? rowIdx + 2 : rowIdx + 1;

    for (let colIdx = 0; colIdx < row.length; colIdx += 1) {
      if (!selectedColumns.has(colIdx)) {
        continue;
      }

      const cellValue = row[colIdx] ?? '';
      if (cellValue.trim().length === 0) {
        continue;
      }

      totalInspectedCells += 1;
      const colInfo = columnMap.get(colIdx);
      const colLabel = colInfo?.displayName ?? `Col ${colIdx + 1}`;
      const det = detectPii(cellValue, detectionOptions);

      for (let i = 0; i < det.entities.length; i += 1) {
        const entity = det.entities[i];
        if (!entity) {
          continue;
        }
        const initialSelection: EntitySelectionState =
          entity.validationStatus === 'REJECTED' || entity.validationStatus === 'CHECKSUM_INVALID'
            ? 'invalid'
            : entityRequiresReviewByDefault(entity)
              ? 'requires_review'
              : 'selected';

        if (initialSelection === 'requires_review') {
          requiresReviewCount += 1;
        }
        uniqueIdentities.add(getIdentityKey(entity));

        const uniqueId = `csv-r${rowIdx}-c${colIdx}-${entity.id}-${i}`;
        matches.push({
          id: uniqueId,
          entity: {
            ...entity,
            id: uniqueId,
          },
          isHeaderCell: false,
          rowIndex: rowIdx,
          rowNumber: displayRowNum,
          columnIndex: colIdx,
          columnDisplayName: colLabel,
          cellReference: `Row ${displayRowNum} · ${colLabel}`,
          selectionState: initialSelection,
        });
      }

      // Yield periodically during large CSV scans to keep UI responsive & cancellable
      if (totalInspectedCells % 200 === 0 && typeof window !== 'undefined') {
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, 0);
        });
      }
    }
  }

  return {
    matches,
    totalInspectedCells,
    totalOccurrences: matches.length,
    uniqueEntities: uniqueIdentities.size,
    requiresReviewCount,
    durationMs: Math.round((nowMs() - startedAt) * 100) / 100,
    cancelled: false,
  };
}

export function toggleCsvMatchSelection(
  matches: ReadonlyArray<CsvCellEntityMatch>,
  matchId: string,
): CsvCellEntityMatch[] {
  return matches.map((item) => {
    if (item.id !== matchId || item.selectionState === 'invalid') {
      return item;
    }
    return {
      ...item,
      selectionState: item.selectionState === 'selected' ? 'excluded' : 'selected',
    };
  });
}

export function approveAllCsvReviewMatches(
  matches: ReadonlyArray<CsvCellEntityMatch>,
): CsvCellEntityMatch[] {
  return matches.map((item) =>
    item.selectionState === 'requires_review'
      ? { ...item, selectionState: 'selected' }
      : item,
  );
}

export function setAllCsvMatchesSelection(
  matches: ReadonlyArray<CsvCellEntityMatch>,
  shouldSelect: boolean,
): CsvCellEntityMatch[] {
  return matches.map((item) => {
    if (item.selectionState === 'invalid') {
      return item;
    }
    return {
      ...item,
      selectionState: shouldSelect ? 'selected' : 'excluded',
    };
  });
}

export interface SanitizeCsvDocumentInput {
  csvData: CsvDocumentData;
  matches: ReadonlyArray<CsvCellEntityMatch>;
  totalInspectedCells: number;
  mode: SanitizationMode;
  fullMaskToken: string;
  partialPolicies: PartialMaskPolicyMap;
}

/**
 * Sanitizes CSV cells cleanly using the real Stage 6 sanitizeText() engine and a single
 * shared ephemeral PlaceholderRegistry across the entire file operation, ensuring
 * duplicate entities receive identical placeholders across rows and columns without
 * modifying the original parsed dataset.
 */
export function sanitizeCsvDocument(
  input: SanitizeCsvDocumentInput,
): DocumentSanitizedCsvResult {
  const startedAt = nowMs();
  const {
    csvData,
    matches,
    totalInspectedCells,
    mode,
    fullMaskToken,
    partialPolicies,
  } = input;

  // Separate deep-copied output arrays so parsed originals stay untouched
  const sanitizedHeaderCells = [...csvData.headerCells];
  const sanitizedRows = csvData.rows.map((row) => [...row]);

  // ONE operation-scoped shared placeholder registry across all CSV cells & optional headers
  const sharedFileRegistry = createPlaceholderRegistry();

  const matchesByCell = new Map<string, CsvCellEntityMatch[]>();
  let excludedOccurrences = 0;
  let requiresReviewOccurrences = 0;
  const uniqueDetectedKeys = new Set<string>();

  for (const m of matches) {
    uniqueDetectedKeys.add(getIdentityKey(m.entity));
    if (m.selectionState === 'excluded') {
      excludedOccurrences += 1;
    } else if (m.selectionState === 'requires_review') {
      requiresReviewOccurrences += 1;
    }

    const key = m.isHeaderCell ? `H:${m.columnIndex}` : `R:${m.rowIndex}:${m.columnIndex}`;
    const existing = matchesByCell.get(key);
    if (existing) {
      existing.push(m);
    } else {
      matchesByCell.set(key, [m]);
    }
  }

  const modifiedCellKeys: string[] = [];
  const replacedByCellKey: Record<string, string[]> = {};
  let sanitizedOccurrences = 0;
  let headerEntitiesModified = 0;

  // Sanitize header cells in column order first (if enabled and selected)
  if (csvData.hasHeaderRow && csvData.scanHeadersEnabled) {
    for (let colIdx = 0; colIdx < sanitizedHeaderCells.length; colIdx += 1) {
      const cellKey = `H:${colIdx}`;
      const cellMatches = matchesByCell.get(cellKey);
      if (!cellMatches || cellMatches.length === 0) {
        continue;
      }

      const selectedEntities = cellMatches
        .filter((m) => m.selectionState === 'selected')
        .map((m) => m.entity);
      if (selectedEntities.length === 0) {
        continue;
      }

      const originalHeader = sanitizedHeaderCells[colIdx] ?? '';
      const res = sanitizeText({
        sourceText: originalHeader,
        detectedEntities: cellMatches.map((m) => m.entity),
        selectedEntityIds: selectedEntities.map((e) => e.id),
        excludedEntityIds: cellMatches
          .filter((m) => m.selectionState === 'excluded')
          .map((m) => m.entity.id),
        requiresReviewEntityIds: cellMatches
          .filter((m) => m.selectionState === 'requires_review')
          .map((m) => m.entity.id),
        mode,
        fullMaskToken,
        partialPolicies,
        placeholderRegistry: sharedFileRegistry,
      });

      if (res.summary.status === 'FAILED' || res.error) {
        throw new Error(res.error ?? `Failed to sanitize header column ${colIdx + 1}.`);
      }

      sanitizedHeaderCells[colIdx] = res.sanitizedText;
      modifiedCellKeys.push(cellKey);
      replacedByCellKey[cellKey] = res.operations.map((op) => op.replacementText);
      sanitizedOccurrences += res.summary.totalSanitizedOccurrences;
      headerEntitiesModified += res.summary.totalSanitizedOccurrences;
    }
  }

  const malformedSet = new Set(csvData.malformedRowIndices);

  // Sanitize data cells strictly in row-major -> column-major order for deterministic _01, _02 numbering
  for (let rowIdx = 0; rowIdx < sanitizedRows.length; rowIdx += 1) {
    if (malformedSet.has(rowIdx)) {
      continue;
    }

    const row = sanitizedRows[rowIdx];
    if (!row) {
      continue;
    }

    for (let colIdx = 0; colIdx < row.length; colIdx += 1) {
      const cellKey = `R:${rowIdx}:${colIdx}`;
      const cellMatches = matchesByCell.get(cellKey);
      if (!cellMatches || cellMatches.length === 0) {
        continue;
      }

      const selectedIds = cellMatches
        .filter((m) => m.selectionState === 'selected')
        .map((m) => m.entity.id);
      if (selectedIds.length === 0) {
        continue;
      }

      const originalCell = row[colIdx] ?? '';
      const res = sanitizeText({
        sourceText: originalCell,
        detectedEntities: cellMatches.map((m) => m.entity),
        selectedEntityIds: selectedIds,
        excludedEntityIds: cellMatches
          .filter((m) => m.selectionState === 'excluded')
          .map((m) => m.entity.id),
        requiresReviewEntityIds: cellMatches
          .filter((m) => m.selectionState === 'requires_review')
          .map((m) => m.entity.id),
        mode,
        fullMaskToken,
        partialPolicies,
        placeholderRegistry: sharedFileRegistry,
      });

      if (res.summary.status === 'FAILED' || res.error) {
        throw new Error(
          res.error ?? `Failed to sanitize row ${rowIdx + 1}, column ${colIdx + 1}.`,
        );
      }

      row[colIdx] = res.sanitizedText;
      modifiedCellKeys.push(cellKey);
      replacedByCellKey[cellKey] = res.operations.map((op) => op.replacementText);
      sanitizedOccurrences += res.summary.totalSanitizedOccurrences;
    }
  }

  const rowIssues: CsvRowIssue[] = [...csvData.rowIssues];
  const failedRowsCount = malformedSet.size;
  const partialRowSet = new Set(
    rowIssues
      .filter((issue) => issue.processingStatus === 'PARTIAL' && issue.rowIndex >= 0)
      .map((issue) => issue.rowIndex),
  );

  const partialRowsCount = partialRowSet.size;
  const skippedRowsCount = failedRowsCount;
  const processedRowsCount = Math.max(0, csvData.rows.length - skippedRowsCount);

  return {
    sanitizedHeaderCells,
    sanitizedRows,
    sanitizedCellCount: modifiedCellKeys.length,
    modifiedCellKeys,
    replacedByCellKey,
    headerEntitiesModified,
    processedRowsCount,
    partialRowsCount,
    skippedRowsCount,
    failedRowsCount,
    rowIssues,
    totalInspectedCells,
    totalDetectedOccurrences: matches.length,
    uniqueEntities: uniqueDetectedKeys.size,
    sanitizedOccurrences,
    excludedOccurrences,
    requiresReviewOccurrences,
    durationMs: Math.round((nowMs() - startedAt) * 100) / 100,
    modeUsed: mode,
  };
}
