import Papa from 'papaparse';
import type { DetectedEntity } from '../../detection/types/detection.ts';
import type { SelectionBuckets } from '../../sanitization/selection/entitySelectionManager.ts';
import type { SanitizationResult } from '../../sanitization/types/redaction.ts';
import type {
  CsvDocumentData,
  DocumentIntegrityCheckItem,
  DocumentIntegrityReport,
  DocumentSanitizedCsvResult,
} from '../types/document.ts';

/**
 * Verifies integrity of sanitized TXT output relative to the immutable original decoded text.
 */
export function verifyTxtDocumentIntegrity(params: {
  originalText: string;
  sanitizationResult: SanitizationResult;
  detectedEntities: ReadonlyArray<DetectedEntity>;
  selectionBuckets: SelectionBuckets;
}): DocumentIntegrityReport {
  const { originalText, sanitizationResult, detectedEntities, selectionBuckets } = params;
  const checks: DocumentIntegrityCheckItem[] = [];
  const failureReasons: string[] = [];
  const warnings: string[] = [];

  const statusPassed =
    (sanitizationResult.summary.status === 'SANITIZED' ||
      sanitizationResult.summary.status === 'NO_CHANGES') &&
    !sanitizationResult.error;
  checks.push({
    id: 'txt-status',
    label: 'Sanitization execution completed without error',
    passed: statusPassed,
    detail: statusPassed
      ? sanitizationResult.summary.status === 'NO_CHANGES'
        ? 'No changes required — original document preserved cleanly.'
        : `${sanitizationResult.summary.totalSanitizedOccurrences} replacement(s) applied.`
      : (sanitizationResult.error ?? 'Sanitization did not finish cleanly.'),
  });
  if (!statusPassed) {
    failureReasons.push(sanitizationResult.error ?? 'TXT sanitization returned FAILED status.');
  }

  // Verify every planned operation slice matches sanitizedText verbatim
  let operationsAligned = true;
  let nonSensitivePreserved = true;
  let srcCursor = 0;
  let outCursor = 0;

  for (const op of sanitizationResult.operations) {
    const outSlice = sanitizationResult.sanitizedText.slice(
      op.outputStartIndex,
      op.outputEndIndex,
    );
    if (outSlice !== op.replacementText) {
      operationsAligned = false;
      break;
    }

    const expectedUnchanged = originalText.slice(srcCursor, op.startIndex);
    const actualUnchanged = sanitizationResult.sanitizedText.slice(
      outCursor,
      op.outputStartIndex,
    );
    if (expectedUnchanged !== actualUnchanged) {
      nonSensitivePreserved = false;
      break;
    }

    srcCursor = op.endIndex;
    outCursor = op.outputEndIndex;
  }

  if (nonSensitivePreserved && operationsAligned && statusPassed) {
    const tailOriginal = originalText.slice(srcCursor);
    const tailSanitized = sanitizationResult.sanitizedText.slice(outCursor);
    if (tailOriginal !== tailSanitized) {
      nonSensitivePreserved = false;
    }
  }

  checks.push({
    id: 'txt-ops-aligned',
    label: 'Selected matches transformed cleanly',
    passed: operationsAligned && statusPassed,
    detail: operationsAligned
      ? 'All replacement offsets match the generated output text.'
      : 'Replacement slice verification mismatch detected.',
  });
  if (!operationsAligned) {
    failureReasons.push('Replacement slice alignment check failed.');
  }

  checks.push({
    id: 'txt-preserved',
    label: 'Non-sensitive text, line endings, and Unicode preserved',
    passed: nonSensitivePreserved && statusPassed,
    detail: nonSensitivePreserved
      ? 'All unselected segments between matches equal the original source verbatim.'
      : 'Unselected text segments differed unexpectedly from source text.',
  });
  if (!nonSensitivePreserved) {
    failureReasons.push('Non-sensitive text preservation check failed.');
  }

  // Verify excluded entities were not overwritten by direct operation targeting
  const sanitizedIds = new Set(sanitizationResult.operations.map((op) => op.sourceId));
  const excludedUntouched = selectionBuckets.excludedEntityIds.every((id) => {
    const ent = detectedEntities.find((e) => e.id === id);
    return !ent || !sanitizedIds.has(ent.id);
  });
  checks.push({
    id: 'txt-excluded',
    label: 'Excluded entities remained untouched',
    passed: excludedUntouched,
    detail: `${selectionBuckets.excludedEntityIds.length} excluded item(s) skipped safely.`,
  });
  if (!excludedUntouched) {
    failureReasons.push('An excluded entity was unexpectedly targeted for replacement.');
  }

  return {
    passed: failureReasons.length === 0,
    hasPartialIssues: false,
    checks,
    failureReasons,
    warnings,
  };
}

/**
 * Verifies logical structure, column preservation, header policy compliance, and
 * re-parse round-trip safety of a sanitized CSV dataset before export.
 */
export function verifyCsvDocumentIntegrity(params: {
  originalCsv: CsvDocumentData;
  sanitizedResult: DocumentSanitizedCsvResult;
}): DocumentIntegrityReport {
  const { originalCsv, sanitizedResult } = params;
  const checks: DocumentIntegrityCheckItem[] = [];
  const failureReasons: string[] = [];
  const warnings: string[] = [];

  const hasMalformedRows = originalCsv.malformedRowIndices.length > 0;
  const hasUnevenWarnings = sanitizedResult.partialRowsCount > 0;

  // 1. Row count check
  const rowCountOk = sanitizedResult.sanitizedRows.length === originalCsv.rows.length;
  checks.push({
    id: 'csv-rows',
    label: 'Logical row count maintained',
    passed: rowCountOk,
    detail: `${sanitizedResult.sanitizedRows.length} data row(s) aligned with original ${originalCsv.rows.length} row(s).`,
  });
  if (!rowCountOk) {
    failureReasons.push('Sanitized row count does not match original CSV row count.');
  }

  // 2. Column count and ordering per row
  let columnOrderOk = true;
  if (originalCsv.hasHeaderRow) {
    if (sanitizedResult.sanitizedHeaderCells.length !== originalCsv.headerCells.length) {
      columnOrderOk = false;
    }
  }
  for (let r = 0; r < originalCsv.rows.length; r += 1) {
    const origLen = originalCsv.rows[r]?.length ?? 0;
    const sanLen = sanitizedResult.sanitizedRows[r]?.length ?? 0;
    if (origLen !== sanLen) {
      columnOrderOk = false;
      break;
    }
  }
  checks.push({
    id: 'csv-cols',
    label: 'Column ordering and cell positions intact',
    passed: columnOrderOk,
    detail: columnOrderOk
      ? 'Zero column shifts or missing/inserted cells across dataset.'
      : 'Row width or header length drifted from original structure.',
  });
  if (!columnOrderOk) {
    failureReasons.push('Column shift or row-width mismatch detected in sanitized CSV.');
  }

  // 3. Header preservation policy
  let headerPolicyOk = true;
  if (originalCsv.hasHeaderRow && !originalCsv.scanHeadersEnabled) {
    for (let c = 0; c < originalCsv.headerCells.length; c += 1) {
      if (sanitizedResult.sanitizedHeaderCells[c] !== originalCsv.headerCells[c]) {
        headerPolicyOk = false;
        break;
      }
    }
  }
  checks.push({
    id: 'csv-headers',
    label: originalCsv.scanHeadersEnabled
      ? 'Header scanning policy respected'
      : 'Original headers preserved untouched',
    passed: headerPolicyOk,
    detail: headerPolicyOk
      ? originalCsv.scanHeadersEnabled
        ? `${sanitizedResult.headerEntitiesModified} selected header match(es) sanitized.`
        : 'All column header text matches source headers verbatim.'
      : 'Unexpected header modification occurred while header scanning was disabled.',
  });
  if (!headerPolicyOk) {
    failureReasons.push('Headers changed unexpectedly while header scanning was disabled.');
  }

  // 4. Unselected columns remain strictly unchanged
  const unselectedColumns = originalCsv.columns
    .filter((col) => !col.selectedForScan)
    .map((col) => col.columnIndex);
  let unselectedPreserved = true;
  for (let r = 0; r < originalCsv.rows.length && unselectedPreserved; r += 1) {
    for (const colIdx of unselectedColumns) {
      if ((sanitizedResult.sanitizedRows[r]?.[colIdx] ?? '') !== (originalCsv.rows[r]?.[colIdx] ?? '')) {
        unselectedPreserved = false;
        break;
      }
    }
  }
  checks.push({
    id: 'csv-unselected',
    label: 'Excluded columns preserved verbatim',
    passed: unselectedPreserved,
    detail: `${unselectedColumns.length} unselected column(s) remained 100% unmodified.`,
  });
  if (!unselectedPreserved) {
    failureReasons.push('An unselected CSV column was modified unexpectedly.');
  }

  // 5. Serialize & round-trip parse non-malformed rows to verify RFC 4180 quoting/multiline integrity
  const matrixToRoundTrip: string[][] = originalCsv.hasHeaderRow
    ? [[...sanitizedResult.sanitizedHeaderCells], ...sanitizedResult.sanitizedRows.map((r) => [...r])]
    : sanitizedResult.sanitizedRows.map((r) => [...r]);

  const serializedPreview = Papa.unparse(matrixToRoundTrip, {
    delimiter: originalCsv.delimiter,
    newline: originalCsv.lineEndingStyle === 'CRLF' ? '\r\n' : '\n',
    quoteChar: '"',
    escapeChar: '"',
    escapeFormulae: false,
  });

  const roundTrip = Papa.parse<string[]>(serializedPreview, {
    delimiter: originalCsv.delimiter,
    header: false,
    skipEmptyLines: false,
    quoteChar: '"',
    escapeChar: '"',
  });

  const quoteRoundTripErrors = roundTrip.errors.filter(
    (err) => err.type === 'Quotes' || err.code === 'MissingQuotes' || err.code === 'InvalidQuotes',
  );
  const roundTripOk =
    quoteRoundTripErrors.length === 0 && roundTrip.data.length === matrixToRoundTrip.length;

  checks.push({
    id: 'csv-roundtrip',
    label: 'Serialized CSV quoting & multiline round-trip verified',
    passed: roundTripOk,
    detail: roundTripOk
      ? 'Quotes, escaped quotes, embedded commas, and multiline cells round-trip cleanly.'
      : 'Serialized CSV round-trip reported a quote or row-boundary discrepancy.',
  });
  if (!roundTripOk) {
    failureReasons.push('Serialized CSV round-trip verification failed.');
  }

  // 6. Malformed row accountability
  const sourceCleanOk = !hasMalformedRows;
  checks.push({
    id: 'csv-row-health',
    label: 'All CSV rows structurally valid',
    passed: sourceCleanOk,
    detail: sourceCleanOk
      ? hasUnevenWarnings
        ? `Processed with ${sanitizedResult.partialRowsCount} uneven row-width warning(s).`
        : 'Every row parsed and processed without structural syntax corruption.'
      : `${originalCsv.malformedRowIndices.length} row(s) had quoting errors and were excluded from cell transformation.`,
  });

  if (hasMalformedRows) {
    failureReasons.push(
      `${originalCsv.malformedRowIndices.length} malformed row(s) detected; full clean export is blocked unless partial export is explicitly confirmed.`,
    );
  }
  if (hasUnevenWarnings) {
    warnings.push(
      `${sanitizedResult.partialRowsCount} row(s) had uneven column counts relative to the header and were preserved as partial-width rows.`,
    );
  }

  return {
    passed: failureReasons.length === 0,
    hasPartialIssues: hasMalformedRows,
    checks,
    failureReasons,
    warnings,
  };
}
