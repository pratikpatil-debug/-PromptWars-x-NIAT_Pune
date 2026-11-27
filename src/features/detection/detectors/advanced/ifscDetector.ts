import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { hasSurroundingContext } from './contextHelpers.ts';

/**
 * Indian IFSC format: 4 alphabetic bank chars + '0' + 6 alphanumeric branch chars.
 */
const IFSC_PATTERN = /(?<![A-Za-z0-9])([A-Za-z]{4}0[A-Za-z0-9]{6})(?![A-Za-z0-9])/g;
const IFSC_CONTEXT_PATTERN = /\b(?:ifsc|branch|bank|neft|rtgs|imps|account|beneficiary)\b/i;

export function detectIfscCodes(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  IFSC_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = IFSC_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;
    const upper = matchedValue.toUpperCase();
    const hasContext = hasSurroundingContext(text, startIndex, endIndex, IFSC_CONTEXT_PATTERN, 42, 24);

    accepted.push({
      entityType: 'ifsc',
      entityLabel: 'IFSC',
      detectorSource: 'advanced',
      startIndex,
      endIndex,
      matchedValue,
      normalizedIdentityKey: upper,
      validationStatus: hasContext ? 'CONTEXTUAL_CANDIDATE' : 'FORMAT_MATCH',
      confidenceCategory: hasContext ? 'HIGH_RULE_MATCH' : 'STANDARD_FORMAT',
      contextInformation: hasContext
        ? `Bank prefix '${upper.slice(0, 4)}' with IFSC/bank context (not branch verified)`
        : `IFSC 4A-0-6AN format match (not branch verified)`,
    });

    match = IFSC_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
