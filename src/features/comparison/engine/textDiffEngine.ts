import type { DetectedEntity } from '../../detection/types/detection.ts';
import { getEntitySelectionState, type SelectionBuckets } from '../../sanitization/selection/entitySelectionManager.ts';
import type {
  ReplacementOperation,
  SanitizationResult,
} from '../../sanitization/types/redaction.ts';
import type {
  CharWordSpan,
  CharacterWordDiffPair,
  LineDiffRow,
  TextComparisonResult,
  TextDiffSegment,
} from '../types/comparison.ts';

export const MAX_DETAILED_TEXT_DIFF_CHARS = 180_000;
const MAX_LINE_DIFF_ROWS = 4_500;
const MAX_LCS_TOKENS = 280;

/**
 * Splits text into word, whitespace, and punctuation tokens while keeping
 * every character verbatim for lossless inline/word diff reconstruction.
 */
export function tokenizeTextWords(text: string): string[] {
  if (text.length === 0) {
    return [];
  }
  return text.match(/[A-Za-z0-9_]+|\s+|[^\sA-Za-z0-9_]+/g) ?? Array.from(text);
}

function coalesceSpans(spans: ReadonlyArray<CharWordSpan>): CharWordSpan[] {
  const result: CharWordSpan[] = [];
  for (const span of spans) {
    if (span.text.length === 0) {
      continue;
    }
    const last = result[result.length - 1];
    if (last && last.kind === span.kind) {
      last.text += span.text;
    } else {
      result.push({ kind: span.kind, text: span.text });
    }
  }
  return result;
}

/**
 * Bounded Myers/LCS sequence diff producing aligned original & sanitized token spans.
 * Falls back cleanly if sequences exceed MAX_LCS_TOKENS to keep browser responsive.
 */
export function diffTokenSequence(
  origTokens: ReadonlyArray<string>,
  sanTokens: ReadonlyArray<string>,
): { originalSpans: CharWordSpan[]; sanitizedSpans: CharWordSpan[]; fallbackUsed: boolean } {
  const n = origTokens.length;
  const m = sanTokens.length;

  if (n === 0 && m === 0) {
    return { originalSpans: [], sanitizedSpans: [], fallbackUsed: false };
  }

  if (n > MAX_LCS_TOKENS || m > MAX_LCS_TOKENS) {
    return {
      originalSpans: n > 0 ? [{ kind: 'removed', text: origTokens.join('') }] : [],
      sanitizedSpans: m > 0 ? [{ kind: 'added', text: sanTokens.join('') }] : [],
      fallbackUsed: true,
    };
  }

  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));

  for (let i = n - 1; i >= 0; i -= 1) {
    const row = dp[i];
    const nextRow = dp[i + 1];
    if (!row || !nextRow) {
      continue;
    }
    const tokI = origTokens[i];
    for (let j = m - 1; j >= 0; j -= 1) {
      if (tokI === sanTokens[j]) {
        row[j] = (nextRow[j + 1] ?? 0) + 1;
      } else {
        const down = nextRow[j] ?? 0;
        const right = row[j + 1] ?? 0;
        row[j] = down >= right ? down : right;
      }
    }
  }

  const origSpans: CharWordSpan[] = [];
  const sanSpans: CharWordSpan[] = [];
  let i = 0;
  let j = 0;

  while (i < n && j < m) {
    const tokI = origTokens[i] ?? '';
    const tokJ = sanTokens[j] ?? '';
    if (tokI === tokJ) {
      origSpans.push({ kind: 'unchanged', text: tokI });
      sanSpans.push({ kind: 'unchanged', text: tokJ });
      i += 1;
      j += 1;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      origSpans.push({ kind: 'removed', text: tokI });
      i += 1;
    } else {
      sanSpans.push({ kind: 'added', text: tokJ });
      j += 1;
    }
  }

  while (i < n) {
    origSpans.push({ kind: 'removed', text: origTokens[i] ?? '' });
    i += 1;
  }
  while (j < m) {
    sanSpans.push({ kind: 'added', text: sanTokens[j] ?? '' });
    j += 1;
  }

  return {
    originalSpans: coalesceSpans(origSpans),
    sanitizedSpans: coalesceSpans(sanSpans),
    fallbackUsed: false,
  };
}

const GRAPHEME_SEGMENTER =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

/**
 * Splits text into full user-perceived grapheme clusters when supported so combining
 * marks, Devanagari matras, and ZWJ emoji never split across diff spans.
 */
export function splitGraphemes(text: string): string[] {
  if (text.length === 0) {
    return [];
  }
  if (!GRAPHEME_SEGMENTER) {
    return Array.from(text);
  }
  const clusters: string[] = [];
  for (const segment of GRAPHEME_SEGMENTER.segment(text)) {
    clusters.push(segment.segment);
  }
  return clusters;
}

export function computeGranularDiffPair(
  operationId: string,
  originalSlice: string,
  replacementSlice: string,
): CharacterWordDiffPair {
  const charDiff = diffTokenSequence(
    splitGraphemes(originalSlice),
    splitGraphemes(replacementSlice),
  );
  const wordDiff = diffTokenSequence(
    tokenizeTextWords(originalSlice),
    tokenizeTextWords(replacementSlice),
  );

  return {
    operationId,
    charOriginal: charDiff.originalSpans,
    charSanitized: charDiff.sanitizedSpans,
    wordOriginal: wordDiff.originalSpans,
    wordSanitized: wordDiff.sanitizedSpans,
    fallbackReason:
      charDiff.fallbackUsed || wordDiff.fallbackUsed
        ? `Bounded token diff threshold (${MAX_LCS_TOKENS} tokens) applied for responsiveness.`
        : undefined,
  };
}

function buildLineStarts(text: string): number[] {
  const starts: number[] = [0];
  let idx = text.indexOf('\n');
  while (idx !== -1) {
    starts.push(idx + 1);
    idx = text.indexOf('\n', idx + 1);
  }
  return starts;
}

function getLineNumberAt(lineStarts: ReadonlyArray<number>, index: number): number {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low <= high) {
    const mid = (low + high) >>> 1;
    const start = lineStarts[mid] ?? 0;
    if (start <= index) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return Math.max(1, high + 1);
}

function buildMaskedPreviewSummary(op: ReplacementOperation): string {
  return `${op.entityLabel} → ${op.replacementText}`;
}

function buildLineDiffRows(
  originalText: string,
  sanitizedText: string,
  operations: ReadonlyArray<ReplacementOperation>,
  origLineStarts: ReadonlyArray<number>,
): { rows: LineDiffRow[]; changedLines: number; unchangedLines: number; truncatedByLimit: boolean } {
  const origLines = originalText.split(/\r\n|\n/);
  const sanLines = sanitizedText.split(/\r\n|\n/);
  const maxLines = Math.max(origLines.length, sanLines.length);

  if (maxLines > MAX_LINE_DIFF_ROWS) {
    return {
      rows: [],
      changedLines: operations.length,
      unchangedLines: Math.max(0, origLines.length - operations.length),
      truncatedByLimit: true,
    };
  }

  // Track which operations affect each original 1-based line in O(log L)
  const opsByOrigLine = new Map<number, ReplacementOperation[]>();
  for (const op of operations) {
    const startLine = getLineNumberAt(origLineStarts, op.startIndex);
    const endLine = getLineNumberAt(origLineStarts, Math.max(op.startIndex, op.endIndex - 1));
    for (let ln = startLine; ln <= endLine; ln += 1) {
      const arr = opsByOrigLine.get(ln);
      if (arr) {
        arr.push(op);
      } else {
        opsByOrigLine.set(ln, [op]);
      }
    }
  }

  // If line counts are identical (standard case when replacements stay single-line) pair 1:1 reliably
  if (origLines.length === sanLines.length) {
    const rows: LineDiffRow[] = [];
    let changedLines = 0;
    let unchangedLines = 0;

    for (let idx = 0; idx < origLines.length; idx += 1) {
      const lineNum = idx + 1;
      const oLine = origLines[idx] ?? '';
      const sLine = sanLines[idx] ?? '';
      const lineOps = opsByOrigLine.get(lineNum) ?? [];
      const isChanged = oLine !== sLine || lineOps.length > 0;
      if (isChanged) {
        changedLines += 1;
      } else {
        unchangedLines += 1;
      }
      rows.push({
        id: `line-${lineNum}`,
        originalLineNumber: lineNum,
        sanitizedLineNumber: lineNum,
        kind: isChanged ? 'replaced' : 'unchanged',
        originalLine: oLine,
        sanitizedLine: sLine,
        operationsOnLine: lineOps,
      });
    }

    return { rows, changedLines, unchangedLines, truncatedByLimit: false };
  }

  // Fallback sequence alignment across lines when multiline entities altered line count
  const rows: LineDiffRow[] = [];
  let changedLines = 0;
  let unchangedLines = 0;
  for (let idx = 0; idx < maxLines; idx += 1) {
    const hasOrig = idx < origLines.length;
    const hasSan = idx < sanLines.length;
    const oLine = origLines[idx] ?? '';
    const sLine = sanLines[idx] ?? '';
    const lineOps = hasOrig ? (opsByOrigLine.get(idx + 1) ?? []) : [];

    let kind: LineDiffRow['kind'] = 'unchanged';
    if (hasOrig && !hasSan) {
      kind = 'removed';
    } else if (!hasOrig && hasSan) {
      kind = 'added';
    } else if (oLine !== sLine || lineOps.length > 0) {
      kind = 'replaced';
    }

    if (kind === 'unchanged') {
      unchangedLines += 1;
    } else {
      changedLines += 1;
    }

    rows.push({
      id: `line-a-${idx + 1}`,
      originalLineNumber: hasOrig ? idx + 1 : null,
      sanitizedLineNumber: hasSan ? idx + 1 : null,
      kind,
      originalLine: oLine,
      sanitizedLine: sLine,
      operationsOnLine: lineOps,
    });
  }

  return { rows, changedLines, unchangedLines, truncatedByLimit: false };
}

/**
 * Generates an accurate entity-anchored comparison directly from Stage 5 entities,
 * Stage 6 replacement operations, and selection buckets — never inferring or
 * recomputing false entity correspondences solely from sanitized output.
 */
export function buildTextComparison(params: {
  sourceKind: 'raw_text' | 'txt';
  originalText: string;
  sanitizationResult: SanitizationResult;
  detectedEntities: ReadonlyArray<DetectedEntity>;
  selectionBuckets: SelectionBuckets;
}): TextComparisonResult {
  const {
    sourceKind,
    originalText,
    sanitizationResult,
    detectedEntities,
    selectionBuckets,
  } = params;

  const sanitizedText = sanitizationResult.sanitizedText;
  const operations = [...sanitizationResult.operations].sort(
    (a, b) => a.startIndex - b.startIndex,
  );
  const origLineStarts = buildLineStarts(originalText);
  const sanLineStarts = buildLineStarts(sanitizedText);
  const detectedById = new Map(detectedEntities.map((entity) => [entity.id, entity]));

  // Collect skipped entities (excluded or requires_review) to annotate unchanged regions accurately
  const skippedEntities = detectedEntities
    .filter((entity) => {
      const st = getEntitySelectionState(entity, selectionBuckets);
      return st === 'excluded' || st === 'requires_review';
    })
    .sort((a, b) => a.startIndex - b.startIndex);

  const segments: TextDiffSegment[] = [];
  const navigableChanges: TextDiffSegment[] = [];
  const granularDiffByOpId: Record<string, CharacterWordDiffPair> = {};

  const sizeExceeded =
    originalText.length > MAX_DETAILED_TEXT_DIFF_CHARS ||
    sanitizedText.length > MAX_DETAILED_TEXT_DIFF_CHARS;

  let srcCursor = 0;
  let outCursor = 0;
  let skippedCursor = 0;

  const emitGapWithSkippedMarkers = (gapEndOrig: number, gapEndOut: number) => {
    let localOrig = srcCursor;
    let localOut = outCursor;

    while (skippedCursor < skippedEntities.length) {
      const skipped = skippedEntities[skippedCursor];
      if (!skipped) {
        break;
      }
      if (skipped.startIndex >= gapEndOrig) {
        break;
      }
      if (skipped.startIndex < localOrig || skipped.endIndex > gapEndOrig) {
        skippedCursor += 1;
        continue;
      }

      if (skipped.startIndex > localOrig) {
        const prefixLen = skipped.startIndex - localOrig;
        const origSlice = originalText.slice(localOrig, skipped.startIndex);
        segments.push({
          id: `seg-unch-${localOrig}-${skipped.startIndex}`,
          kind: 'unchanged',
          originalText: origSlice,
          sanitizedText: sanitizedText.slice(localOut, localOut + prefixLen),
          originalStart: localOrig,
          originalEnd: skipped.startIndex,
          sanitizedStart: localOut,
          sanitizedEnd: localOut + prefixLen,
          lineNumber: getLineNumberAt(origLineStarts, localOrig),
          sanitizedLineNumber: getLineNumberAt(sanLineStarts, localOut),
        });
        localOrig += prefixLen;
        localOut += prefixLen;
      }

      const skippedLen = skipped.endIndex - skipped.startIndex;
      const selectionState = getEntitySelectionState(skipped, selectionBuckets);
      const kind = selectionState === 'requires_review' ? 'requires_review' : 'excluded';
      const origSkippedText = originalText.slice(skipped.startIndex, skipped.endIndex);
      const seg: TextDiffSegment = {
        id: `seg-skip-${skipped.id}`,
        kind,
        originalText: origSkippedText,
        sanitizedText: sanitizedText.slice(localOut, localOut + skippedLen),
        originalStart: skipped.startIndex,
        originalEnd: skipped.endIndex,
        sanitizedStart: localOut,
        sanitizedEnd: localOut + skippedLen,
        lineNumber: skipped.lineNumber,
        sanitizedLineNumber: getLineNumberAt(sanLineStarts, localOut),
        entityId: skipped.id,
        entityType: skipped.entityType,
        entityLabel: skipped.entityLabel,
        validationStatus: skipped.validationStatus,
        selectionState,
        maskedContextPreview: `${skipped.entityLabel} (${kind === 'excluded' ? 'Excluded' : 'Requires Review'})`,
      };
      segments.push(seg);
      navigableChanges.push(seg);
      localOrig += skippedLen;
      localOut += skippedLen;
      skippedCursor += 1;
    }

    if (localOrig < gapEndOrig && localOut <= gapEndOut) {
      const remOrig = originalText.slice(localOrig, gapEndOrig);
      const remSan = sanitizedText.slice(localOut, gapEndOut);
      segments.push({
        id: `seg-unch-${localOrig}-${gapEndOrig}`,
        kind: 'unchanged',
        originalText: remOrig,
        sanitizedText: remSan,
        originalStart: localOrig,
        originalEnd: gapEndOrig,
        sanitizedStart: localOut,
        sanitizedEnd: gapEndOut,
        lineNumber: getLineNumberAt(origLineStarts, localOrig),
        sanitizedLineNumber: getLineNumberAt(sanLineStarts, localOut),
      });
    }
  };

  for (const op of operations) {
    if (op.startIndex > srcCursor) {
      emitGapWithSkippedMarkers(op.startIndex, op.outputStartIndex);
    }

    const originalSlice = originalText.slice(op.startIndex, op.endIndex);
    const sanitizedSlice = sanitizedText.slice(op.outputStartIndex, op.outputEndIndex);
    const matchedEntity = detectedById.get(op.sourceId);

    const diffKind =
      sanitizedSlice.length === 0
        ? 'removed'
        : originalSlice.length === 0
          ? 'added'
          : 'replaced';

    const repSegment: TextDiffSegment = {
      id: `seg-op-${op.operationId}`,
      kind: diffKind,
      originalText: originalSlice,
      sanitizedText: sanitizedSlice,
      originalStart: op.startIndex,
      originalEnd: op.endIndex,
      sanitizedStart: op.outputStartIndex,
      sanitizedEnd: op.outputEndIndex,
      lineNumber: matchedEntity?.lineNumber ?? getLineNumberAt(origLineStarts, op.startIndex),
      sanitizedLineNumber: getLineNumberAt(sanLineStarts, op.outputStartIndex),
      entityId: op.sourceId,
      entityType: op.entityType,
      entityLabel: op.entityLabel,
      validationStatus: matchedEntity?.validationStatus ?? 'manual',
      modeUsed: op.modeUsed,
      selectionState: 'selected',
      maskedContextPreview: buildMaskedPreviewSummary(op),
    };

    segments.push(repSegment);
    navigableChanges.push(repSegment);

    if (!sizeExceeded) {
      granularDiffByOpId[op.operationId] = computeGranularDiffPair(
        op.operationId,
        originalSlice,
        sanitizedSlice,
      );
    }

    srcCursor = op.endIndex;
    outCursor = op.outputEndIndex;
  }

  if (srcCursor < originalText.length || outCursor < sanitizedText.length) {
    emitGapWithSkippedMarkers(originalText.length, sanitizedText.length);
  }

  const lineDiff = buildLineDiffRows(originalText, sanitizedText, operations, origLineStarts);
  const manualCount = sanitizationResult.summary.manualRedactionsCount;

  const sizeWarning = sizeExceeded
    ? `Document length (${originalText.length.toLocaleString()} chars) exceeds detailed character/word diff safeguard (${MAX_DETAILED_TEXT_DIFF_CHARS.toLocaleString()} chars). Entity-aware comparison and sanitized output remain active.`
    : lineDiff.truncatedByLimit
      ? `Line diff display capped above ${MAX_LINE_DIFF_ROWS.toLocaleString()} lines for UI responsiveness.`
      : undefined;

  return {
    sourceKind,
    segments,
    navigableChanges,
    lineRows: lineDiff.rows,
    granularDiffByOpId,
    summary: {
      totalDetectedOccurrences: detectedEntities.length + manualCount,
      totalSanitizedOccurrences: sanitizationResult.summary.totalSanitizedOccurrences,
      uniqueEntities: sanitizationResult.summary.uniqueEntitiesSanitized,
      excludedCount: sanitizationResult.summary.excludedEntitiesCount,
      requiresReviewCount: sanitizationResult.summary.requiresReviewCount,
      manualCount,
      changedLinesCount: lineDiff.changedLines,
      unchangedLinesCount: lineDiff.unchangedLines,
      removedTokensCount: operations.filter((o) => o.replacementText.length === 0).length,
      addedTokensCount: 0,
      categoriesAffected: sanitizationResult.summary.categoriesProcessed,
      modeUsed: sanitizationResult.summary.mode,
      detailedDiffSkippedDueToSize: sizeExceeded || lineDiff.truncatedByLimit,
      sizeWarning,
    },
  };
}
