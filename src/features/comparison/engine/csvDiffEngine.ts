import type {
  CsvCellEntityMatch,
  CsvDocumentData,
  DocumentSanitizedCsvResult,
} from '../../documents/types/document.ts';
import type {
  CsvCellComparisonRecord,
  CsvComparisonResult,
} from '../types/comparison.ts';

/**
 * Builds structured row/cell comparison metadata directly from Stage 7 original
 * parsed CSV matrices and sanitized output matrices — never treating CSV purely
 * as unstructured flat text lines.
 */
export function buildCsvComparison(params: {
  originalCsv: CsvDocumentData;
  matches: ReadonlyArray<CsvCellEntityMatch>;
  sanitizedResult: DocumentSanitizedCsvResult;
}): CsvComparisonResult {
  const { originalCsv, matches, sanitizedResult } = params;
  const colNameMap = new Map(originalCsv.columns.map((c) => [c.columnIndex, c.displayName]));
  const malformedSet = new Set(originalCsv.malformedRowIndices);

  const matchesByCellKey = new Map<string, CsvCellEntityMatch[]>();
  for (const m of matches) {
    const key = m.isHeaderCell ? `H:${m.columnIndex}` : `R:${m.rowIndex}:${m.columnIndex}`;
    const list = matchesByCellKey.get(key);
    if (list) {
      list.push(m);
    } else {
      matchesByCellKey.set(key, [m]);
    }
  }

  const cells: CsvCellComparisonRecord[] = [];
  let changedCellsCount = 0;
  let unchangedCellsCount = 0;
  let sanitizedEntityCellsCount = 0;
  let excludedEntityCellsCount = 0;
  let attentionCellsCount = 0;
  let headerChangedCount = 0;

  // Compare Header Cells when header row exists and either headers were scanned or changed
  if (originalCsv.hasHeaderRow && originalCsv.scanHeadersEnabled) {
    for (let colIdx = 0; colIdx < originalCsv.headerCells.length; colIdx += 1) {
      const cellKey = `H:${colIdx}`;
      const origVal = originalCsv.headerCells[colIdx] ?? '';
      const sanVal = sanitizedResult.sanitizedHeaderCells[colIdx] ?? '';
      const cellMatches = matchesByCellKey.get(cellKey) ?? [];
      const sanitizedCount = cellMatches.filter((m) => m.selectionState === 'selected').length;
      const excludedCount = cellMatches.filter((m) => m.selectionState === 'excluded').length;
      const reviewCount = cellMatches.filter(
        (m) => m.selectionState === 'requires_review' || m.selectionState === 'invalid',
      ).length;
      const tokens = sanitizedResult.replacedByCellKey[cellKey] ?? [];
      const isChanged = origVal !== sanVal || tokens.length > 0;

      let kind: CsvCellComparisonRecord['kind'] = 'unchanged';
      if (isChanged) {
        kind = 'changed';
        changedCellsCount += 1;
        headerChangedCount += 1;
      } else {
        unchangedCellsCount += 1;
        if (reviewCount > 0) {
          kind = 'requires_attention';
        } else if (excludedCount > 0) {
          kind = 'excluded_entities';
        }
      }

      if (sanitizedCount > 0 && isChanged) {
        sanitizedEntityCellsCount += 1;
      }
      if (excludedCount > 0) {
        excludedEntityCellsCount += 1;
      }
      if (reviewCount > 0) {
        attentionCellsCount += 1;
      }

      const colLabel = colNameMap.get(colIdx) ?? `Col ${colIdx + 1}`;
      cells.push({
        cellKey,
        isHeader: true,
        rowIndex: -1,
        rowNumber: 0,
        columnIndex: colIdx,
        columnDisplayName: colLabel,
        cellReference: `Header · ${colLabel}`,
        kind,
        originalValue: origVal,
        sanitizedValue: sanVal,
        sanitizedEntityCount: sanitizedCount,
        excludedEntityCount: excludedCount,
        requiresReviewCount: reviewCount,
        replacementTokens: tokens,
        entityTypesPresent: Array.from(new Set(cellMatches.map((m) => m.entity.entityType))),
        primaryMatch: cellMatches[0],
      });
    }
  }

  // Compare Data Cells Row by Row
  for (let rowIdx = 0; rowIdx < originalCsv.rows.length; rowIdx += 1) {
    const origRow = originalCsv.rows[rowIdx] ?? [];
    const sanRow = sanitizedResult.sanitizedRows[rowIdx] ?? [];
    const displayRowNum = originalCsv.hasHeaderRow ? rowIdx + 2 : rowIdx + 1;
    const isMalformed = malformedSet.has(rowIdx);
    const width = Math.max(originalCsv.columns.length, origRow.length, sanRow.length);

    for (let colIdx = 0; colIdx < width; colIdx += 1) {
      const cellKey = `R:${rowIdx}:${colIdx}`;
      const origVal = origRow[colIdx] ?? '';
      const sanVal = sanRow[colIdx] ?? '';
      const cellMatches = matchesByCellKey.get(cellKey) ?? [];
      const sanitizedCount = cellMatches.filter((m) => m.selectionState === 'selected').length;
      const excludedCount = cellMatches.filter((m) => m.selectionState === 'excluded').length;
      const reviewCount = cellMatches.filter(
        (m) => m.selectionState === 'requires_review' || m.selectionState === 'invalid',
      ).length;
      const tokens = sanitizedResult.replacedByCellKey[cellKey] ?? [];
      const isChanged = !isMalformed && (origVal !== sanVal || tokens.length > 0);

      let kind: CsvCellComparisonRecord['kind'] = 'unchanged';
      if (isMalformed) {
        kind = 'malformed_skipped';
        attentionCellsCount += 1;
      } else if (isChanged) {
        kind = 'changed';
        changedCellsCount += 1;
      } else {
        unchangedCellsCount += 1;
        if (reviewCount > 0) {
          kind = 'requires_attention';
        } else if (excludedCount > 0) {
          kind = 'excluded_entities';
        }
      }

      if (sanitizedCount > 0 && isChanged) {
        sanitizedEntityCellsCount += 1;
      }
      if (excludedCount > 0) {
        excludedEntityCellsCount += 1;
      }
      if (reviewCount > 0 && !isMalformed) {
        attentionCellsCount += 1;
      }

      const colLabel = colNameMap.get(colIdx) ?? `Col ${colIdx + 1}`;
      cells.push({
        cellKey,
        isHeader: false,
        rowIndex: rowIdx,
        rowNumber: displayRowNum,
        columnIndex: colIdx,
        columnDisplayName: colLabel,
        cellReference: `Row ${displayRowNum} · ${colLabel}`,
        kind,
        originalValue: origVal,
        sanitizedValue: sanVal,
        sanitizedEntityCount: sanitizedCount,
        excludedEntityCount: excludedCount,
        requiresReviewCount: reviewCount,
        replacementTokens: tokens,
        entityTypesPresent: Array.from(new Set(cellMatches.map((m) => m.entity.entityType))),
        primaryMatch: cellMatches[0],
      });
    }
  }

  const structuralNotes: string[] = [];
  if (!originalCsv.scanHeadersEnabled && originalCsv.hasHeaderRow) {
    structuralNotes.push('Column headers preserved verbatim (header scanning disabled).');
  } else if (originalCsv.scanHeadersEnabled && headerChangedCount > 0) {
    structuralNotes.push(
      `Header scanning modified ${headerChangedCount} column header(s) while keeping column indexes fixed.`,
    );
  }
  if (originalCsv.columns.some((c) => c.isDuplicateHeader)) {
    structuralNotes.push(
      'Duplicate header names are compared using stable internal column indexes.',
    );
  }
  if (originalCsv.malformedRowIndices.length > 0) {
    structuralNotes.push(
      `${originalCsv.malformedRowIndices.length} malformed row(s) flagged as skipped without altering structure.`,
    );
  }
  if (sanitizedResult.partialRowsCount > 0) {
    structuralNotes.push(
      `${sanitizedResult.partialRowsCount} uneven row-width line(s) preserved cleanly without shifting cells.`,
    );
  }

  return {
    cells,
    changedCellsCount,
    unchangedCellsCount,
    sanitizedEntityCellsCount,
    excludedEntityCellsCount,
    attentionCellsCount,
    malformedSkippedRowsCount: originalCsv.malformedRowIndices.length,
    headerChangedCount,
    totalDetectedOccurrences: sanitizedResult.totalDetectedOccurrences,
    totalSanitizedOccurrences: sanitizedResult.sanitizedOccurrences,
    uniqueEntities: sanitizedResult.uniqueEntities,
    modeUsed: sanitizedResult.modeUsed,
    structuralNotes,
  };
}
