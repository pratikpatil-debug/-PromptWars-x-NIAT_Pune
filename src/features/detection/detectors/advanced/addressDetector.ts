import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';

const LABELED_ADDRESS_PATTERN =
  /(?:^|\n)[ \t]*(?:Residential\s+Address|Mailing\s+Address|Shipping\s+Address|Billing\s+Address|Permanent\s+Address|Current\s+Address|Address|Addr)\s*:\s*([^\n]{8,140})/gi;

const STREET_INDICATOR =
  /\b(?:Flat|Plot|House\s*No\.?|H\.?\s*No\.?|Door\s*No\.?|Sector|Block|Street|St\.?|Road|Rd\.?|Lane|Cross|Main|Nagar|Colony|Vihar|Layout|Enclave|Avenue|Park|Society|Apt|Apartment)\b/i;

const PIN_SUFFIX = /\b[1-8]\d{5}\b/;

export function detectAddressCandidates(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];
  const coveredLineRanges: Array<{ start: number; end: number }> = [];

  // 1. Explicit labeled address lines
  LABELED_ADDRESS_PATTERN.lastIndex = 0;
  let labeledMatch: RegExpExecArray | null = LABELED_ADDRESS_PATTERN.exec(text);

  while (labeledMatch !== null) {
    const rawCapture = labeledMatch[1] ?? '';
    const trimmedAtBreak = rawCapture.split(/\s+\|\s+|,\s+(?=(?:Email|Phone|Mobile|PAN|Aadhaar|DOB|UPI|IFSC|Account|Passport)\s*:)/i)[0] ?? rawCapture;
    const trimmed = trimmedAtBreak.trimEnd();
    if (trimmed.length >= 8) {
      const valueOffset = labeledMatch[0].indexOf(rawCapture);
      const startIndex = labeledMatch.index + valueOffset;
      const endIndex = startIndex + trimmed.length;
      coveredLineRanges.push({ start: startIndex, end: endIndex });

      accepted.push({
        entityType: 'address',
        entityLabel: 'Address',
        detectorSource: 'advanced',
        startIndex,
        endIndex,
        matchedValue: trimmed,
        normalizedIdentityKey: trimmed.toLowerCase().replace(/\s+/g, ' '),
        validationStatus: 'HEURISTIC_CANDIDATE',
        confidenceCategory: 'CONTEXT_DEPENDENT',
        contextInformation:
          'Labeled address heuristic candidate — manual review recommended (no geocoding verification)',
      });
    }

    labeledMatch = LABELED_ADDRESS_PATTERN.exec(text);
  }

  // 2. Unlabeled single-line street + PIN heuristics (conservative)
  let lineStart = 0;
  const lines = text.split('\n');
  for (const line of lines) {
    const lineEnd = lineStart + line.length;
    const alreadyCovered = coveredLineRanges.some(
      (range) => lineStart <= range.end && lineEnd >= range.start,
    );

    if (
      !alreadyCovered &&
      line.length >= 16 &&
      line.length <= 160 &&
      STREET_INDICATOR.test(line) &&
      PIN_SUFFIX.test(line)
    ) {
      const leadingSpaces = line.length - line.trimStart().length;
      const trimmed = line.trim();
      const startIndex = lineStart + leadingSpaces;
      const endIndex = startIndex + trimmed.length;

      accepted.push({
        entityType: 'address',
        entityLabel: 'Address',
        detectorSource: 'advanced',
        startIndex,
        endIndex,
        matchedValue: trimmed,
        normalizedIdentityKey: trimmed.toLowerCase().replace(/\s+/g, ' '),
        validationStatus: 'HEURISTIC_CANDIDATE',
        confidenceCategory: 'HEURISTIC_LOW',
        contextInformation:
          'Street/locality + PIN heuristic candidate — manual review recommended',
      });
    }

    lineStart = lineEnd + 1;
  }

  return { accepted, rejected };
}
