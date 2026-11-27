import type {
  DetectionValidationStatus,
  RawCandidateMatch,
  SuppressedCandidate,
} from '../types/detection.ts';

const VALIDATION_WEIGHT: Record<DetectionValidationStatus, number> = {
  CHECKSUM_VALID: 600,
  FORMAT_MATCH: 450,
  CONTEXTUAL_CANDIDATE: 320,
  HEURISTIC_CANDIDATE: 180,
  UNVERIFIED: 100,
  CHECKSUM_INVALID: 50,
  REJECTED: 0,
};

function getCandidatePriority(candidate: RawCandidateMatch): number {
  const sourceBonus = candidate.detectorSource === 'mandatory' ? 200 : 0;
  const validationScore = VALIDATION_WEIGHT[candidate.validationStatus] ?? 0;
  const lengthBonus = Math.min(candidate.endIndex - candidate.startIndex, 80);

  // Broad address heuristic yields to structured entities but absorbs contained PIN codes
  const heuristicPenalty = candidate.entityType === 'address' ? -120 : 0;

  return sourceBonus + validationScore + lengthBonus + heuristicPenalty;
}

function spansOverlap(a: RawCandidateMatch, b: RawCandidateMatch): boolean {
  return a.startIndex < b.endIndex && b.startIndex < a.endIndex;
}

function shouldFirstWin(a: RawCandidateMatch, b: RawCandidateMatch): boolean {
  // Specific domain rule: an enclosing Address span absorbs a PIN code contained within it
  if (
    a.entityType === 'address' &&
    b.entityType === 'pin_code' &&
    a.startIndex <= b.startIndex &&
    b.endIndex <= a.endIndex
  ) {
    return true;
  }
  if (
    b.entityType === 'address' &&
    a.entityType === 'pin_code' &&
    b.startIndex <= a.startIndex &&
    a.endIndex <= b.endIndex
  ) {
    return false;
  }

  // Specific domain rule: explicit UPI handle (name@psp) beats embedded phone digits
  if (
    a.entityType === 'upi_id' &&
    b.entityType === 'phone' &&
    a.startIndex <= b.startIndex &&
    b.endIndex <= a.endIndex
  ) {
    return true;
  }
  if (
    b.entityType === 'upi_id' &&
    a.entityType === 'phone' &&
    b.startIndex <= a.startIndex &&
    a.endIndex <= b.endIndex
  ) {
    return false;
  }

  const priorityA = getCandidatePriority(a);
  const priorityB = getCandidatePriority(b);
  if (priorityA !== priorityB) {
    return priorityA > priorityB;
  }

  const lenA = a.endIndex - a.startIndex;
  const lenB = b.endIndex - b.startIndex;
  if (lenA !== lenB) {
    return lenA > lenB;
  }

  if (a.startIndex !== b.startIndex) {
    return a.startIndex < b.startIndex;
  }

  return a.entityType.localeCompare(b.entityType) <= 0;
}

export interface ResolvedCandidate extends RawCandidateMatch {
  suppressedCandidates: SuppressedCandidate[];
}

/**
 * Resolves overlapping candidate matches deterministically, preserving
 * non-overlapping original-text spans and attaching suppressed candidates for diagnostics.
 */
export function resolveOverlappingCandidates(
  candidates: ReadonlyArray<RawCandidateMatch>,
): ResolvedCandidate[] {
  if (candidates.length === 0) {
    return [];
  }

  const sorted = [...candidates].sort((a, b) => {
    if (a.startIndex !== b.startIndex) {
      return a.startIndex - b.startIndex;
    }
    return b.endIndex - a.endIndex;
  });

  const accepted: ResolvedCandidate[] = [];

  for (const current of sorted) {
    const candidateItem: ResolvedCandidate = {
      ...current,
      suppressedCandidates: [],
    };

    const overlappingIndices: number[] = [];
    for (let i = 0; i < accepted.length; i += 1) {
      const existing = accepted[i];
      if (existing && spansOverlap(existing, candidateItem)) {
        overlappingIndices.push(i);
      }
    }

    if (overlappingIndices.length === 0) {
      accepted.push(candidateItem);
      continue;
    }

    // Check if candidateItem beats ALL overlapping accepted entries
    const beatsAllExisting = overlappingIndices.every((idx) => {
      const existing = accepted[idx];
      return existing ? shouldFirstWin(candidateItem, existing) : true;
    });

    if (beatsAllExisting) {
      // Remove displaced entries in reverse order and record them as suppressed diagnostics
      for (let i = overlappingIndices.length - 1; i >= 0; i -= 1) {
        const idx = overlappingIndices[i];
        if (idx === undefined) {
          continue;
        }
        const displaced = accepted[idx];
        if (displaced) {
          candidateItem.suppressedCandidates.push({
            entityType: displaced.entityType,
            startIndex: displaced.startIndex,
            endIndex: displaced.endIndex,
            reason: `Superseded by higher-priority ${candidateItem.entityType} match`,
          });
          for (const nested of displaced.suppressedCandidates) {
            candidateItem.suppressedCandidates.push(nested);
          }
          accepted.splice(idx, 1);
        }
      }
      accepted.push(candidateItem);
    } else {
      const winnerIdx = overlappingIndices[0];
      const winner = winnerIdx !== undefined ? accepted[winnerIdx] : undefined;
      if (winner) {
        winner.suppressedCandidates.push({
          entityType: candidateItem.entityType,
          startIndex: candidateItem.startIndex,
          endIndex: candidateItem.endIndex,
          reason: `Overlapped with prioritized ${winner.entityType} match`,
        });
      }
    }
  }

  accepted.sort((a, b) => a.startIndex - b.startIndex || a.endIndex - b.endIndex);
  return accepted;
}
