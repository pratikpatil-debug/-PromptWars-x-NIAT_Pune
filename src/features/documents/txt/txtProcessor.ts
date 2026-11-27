import { detectPii, detectPiiAsync, DEFAULT_MAX_SCAN_LENGTH } from '../../detection/engine/detectPii.ts';
import { groupDetectedEntities } from '../../detection/grouping/duplicateGrouper.ts';
import type { ResolvedCandidate } from '../../detection/overlap/overlapResolver.ts';
import type {
  DetectedEntity,
  DetectionEngineResult,
  DetectionOptions,
  RejectedCandidate,
} from '../../detection/types/detection.ts';
import { sanitizeText } from '../../sanitization/engine/sanitizationEngine.ts';
import type { SelectionBuckets } from '../../sanitization/selection/entitySelectionManager.ts';
import type {
  ManualRedactionSelection,
  PartialMaskPolicyMap,
  SanitizationMode,
} from '../../sanitization/types/redaction.ts';
import type {
  DocumentSanitizedTxtResult,
  LineEndingStyle,
  TxtDocumentData,
} from '../types/document.ts';

const TXT_CHUNK_SIZE = 150_000;

export const SYNTHETIC_SAMPLE_TXT = [
  'NULVYRA Synthetic Document Sample — TXT Pipeline',
  'Prepared for: Aarav Sharma',
  'Primary Email: demo@example.test',
  'Escalation Contact: DEMO@example.test (duplicate case variant)',
  'Mobile: +91 98765 43210 | Alternate: 9876543210',
  'Server IP: 192.168.10.25 | PAN: ABCDE1234F',
  'Aadhaar Reference: 2345 6789 9012',
  'Unicode & Script Check: 🛡️ दस्तावेज़ परीक्षण complete.',
  '',
  'Non-sensitive notes and formatting (tabs\tand spacing) remain intact.',
].join('\r\n');

export function detectLineEndingStyle(text: string): LineEndingStyle {
  if (text.length === 0) {
    return 'NONE';
  }
  const hasCrlf = text.includes('\r\n');
  const withoutCrlf = text.replace(/\r\n/g, '');
  const hasBareLf = withoutCrlf.includes('\n');

  if (hasCrlf && hasBareLf) {
    return 'MIXED';
  }
  if (hasCrlf) {
    return 'CRLF';
  }
  if (hasBareLf) {
    return 'LF';
  }
  return 'NONE';
}

export function analyzeTxtDocument(decodedText: string): TxtDocumentData {
  const lineCount =
    decodedText.length === 0 ? 0 : decodedText.replace(/\r\n/g, '\n').split('\n').length;
  return {
    decodedText,
    charCount: decodedText.length,
    lineCount,
    lineEndingStyle: detectLineEndingStyle(decodedText),
  };
}

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function splitTextAtLineBoundaries(source: string, maxChunkSize: number): Array<{ text: string; offset: number }> {
  const chunks: Array<{ text: string; offset: number }> = [];
  let cursor = 0;

  while (cursor < source.length) {
    if (source.length - cursor <= maxChunkSize) {
      chunks.push({ text: source.slice(cursor), offset: cursor });
      break;
    }

    const searchEnd = cursor + maxChunkSize;
    const newlinePos = source.lastIndexOf('\n', searchEnd);
    const splitAt = newlinePos > cursor ? newlinePos + 1 : searchEnd;
    chunks.push({ text: source.slice(cursor, splitAt), offset: cursor });
    cursor = splitAt;
  }

  return chunks;
}

/**
 * Reuses the real Stage 5 detector directly on decoded TXT content.
 * Preserves exact document UTF-16 character offsets across line-boundary chunks
 * for larger TXT files up to the resource safeguard limit.
 */
export async function scanTxtDocumentAsync(
  decodedText: string,
  options: DetectionOptions,
  signal?: AbortSignal,
): Promise<DetectionEngineResult> {
  if (decodedText.length <= DEFAULT_MAX_SCAN_LENGTH) {
    return detectPiiAsync(decodedText, options, signal);
  }

  if (signal?.aborted) {
    throw new DOMException('TXT scan was cancelled.', 'AbortError');
  }

  const startedAt = nowMs();
  const chunks = splitTextAtLineBoundaries(decodedText, TXT_CHUNK_SIZE);
  const shiftedResolved: ResolvedCandidate[] = [];
  const shiftedRejected: RejectedCandidate[] = [];
  const warnings: string[] = [
    `Large TXT file (${decodedText.length.toLocaleString()} chars) scanned locally in ${chunks.length} line-aligned chunks with full cross-document duplicate linking.`,
  ];

  for (const chunk of chunks) {
    if (signal?.aborted) {
      throw new DOMException('TXT scan was cancelled.', 'AbortError');
    }

    const chunkResult = detectPii(chunk.text, {
      ...options,
      maxInputLength: TXT_CHUNK_SIZE + 16_384,
    });

    for (const ent of chunkResult.entities) {
      shiftedResolved.push({
        entityType: ent.entityType,
        entityLabel: ent.entityLabel,
        detectorSource: ent.detectorSource,
        startIndex: ent.startIndex + chunk.offset,
        endIndex: ent.endIndex + chunk.offset,
        matchedValue: ent.matchedValue,
        normalizedIdentityKey: ent.normalizedIdentityKey,
        validationStatus: ent.validationStatus,
        confidenceCategory: ent.confidenceCategory,
        contextInformation: ent.contextInformation,
        checksumDetail: ent.checksumDetail,
        subCategoryDetail: ent.subCategoryDetail,
        suppressedCandidates:
          ent.suppressedCandidates?.map((sup) => ({
            ...sup,
            startIndex: sup.startIndex + chunk.offset,
            endIndex: sup.endIndex + chunk.offset,
          })) ?? [],
      });
    }

    for (const rej of chunkResult.rejectedCandidates) {
      shiftedRejected.push({
        ...rej,
        id: `rej-${String(shiftedRejected.length + 1).padStart(3, '0')}`,
        startIndex: rej.startIndex + chunk.offset,
        endIndex: rej.endIndex + chunk.offset,
      });
    }

    if (typeof window !== 'undefined') {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 0);
      });
    }
  }

  const grouped = groupDetectedEntities(decodedText, shiftedResolved);

  return {
    entities: grouped.entities,
    rejectedCandidates: shiftedRejected,
    duplicateGroups: grouped.duplicateGroups,
    summaryByCategory: grouped.summaryByCategory,
    totalOccurrences: grouped.totalOccurrences,
    uniqueEntities: grouped.uniqueEntities,
    durationMs: Math.round((nowMs() - startedAt) * 100) / 100,
    scannedLength: decodedText.length,
    inputExceededLimit: false,
    warnings,
    presetUsed: options.preset,
    enabledAdvancedCategories:
      options.preset === 'advanced_india' ? (options.enabledAdvancedCategories ?? []) : [],
  };
}

/**
 * Reuses the real Stage 6 sanitizeText() engine directly on the decoded TXT content.
 */
export function sanitizeTxtDocument(params: {
  sourceText: string;
  detectedEntities: ReadonlyArray<DetectedEntity>;
  selectionBuckets: SelectionBuckets;
  manualSelections?: ReadonlyArray<ManualRedactionSelection>;
  mode: SanitizationMode;
  fullMaskToken: string;
  partialPolicies: PartialMaskPolicyMap;
}): DocumentSanitizedTxtResult {
  const {
    sourceText,
    detectedEntities,
    selectionBuckets,
    manualSelections = [],
    mode,
    fullMaskToken,
    partialPolicies,
  } = params;

  const sanitizationResult = sanitizeText({
    sourceText,
    detectedEntities,
    selectedEntityIds: selectionBuckets.selectedEntityIds,
    excludedEntityIds: selectionBuckets.excludedEntityIds,
    requiresReviewEntityIds: selectionBuckets.requiresReviewEntityIds,
    manualSelections,
    mode,
    fullMaskToken,
    partialPolicies,
  });

  return {
    sanitizationResult,
    originalText: sourceText,
    sanitizedText: sanitizationResult.sanitizedText,
    excludedOccurrences: sanitizationResult.summary.excludedEntitiesCount,
    requiresReviewOccurrences: sanitizationResult.summary.requiresReviewCount,
  };
}
