import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { hasSurroundingContext } from './contextHelpers.ts';

/**
 * Indian passport candidate format: 1 valid prefix letter (excluding Q, X, Z)
 * followed by 7 digits ([1-9] + 6 digits).
 */
const PASSPORT_PATTERN =
  /(?<![A-Za-z0-9])([A-PR-WYa-pr-wy][1-9][0-9]{6})(?![A-Za-z0-9])/g;
const PASSPORT_CONTEXT_PATTERN = /\b(?:passport|pp\s*no\.?|travel\s*doc(?:ument)?|visa)\b/i;

export function detectIndianPassports(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  PASSPORT_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = PASSPORT_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;
    const upper = matchedValue.toUpperCase();
    const hasContext = hasSurroundingContext(text, startIndex, endIndex, PASSPORT_CONTEXT_PATTERN, 40, 20);

    accepted.push({
      entityType: 'passport',
      entityLabel: 'Passport',
      detectorSource: 'advanced',
      startIndex,
      endIndex,
      matchedValue,
      normalizedIdentityKey: upper,
      validationStatus: hasContext ? 'CONTEXTUAL_CANDIDATE' : 'HEURISTIC_CANDIDATE',
      confidenceCategory: hasContext ? 'CONTEXT_DEPENDENT' : 'HEURISTIC_LOW',
      contextInformation: hasContext
        ? 'Indian passport-format candidate with document context (not officially verified)'
        : '1L-7N alphanumeric candidate without explicit passport label',
    });

    match = PASSPORT_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
