import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { createSafeDisplayValue } from '../../validators/maskingPreview.ts';
import { extractDigits, validateLuhn } from '../../validators/luhn.ts';

/**
 * Matches candidate 13-19 digit payment card sequences with optional spaces or hyphens.
 * Character classes \d and [ -] are mutually disjoint, preventing backtracking hazards.
 */
const CARD_CANDIDATE_PATTERN =
  /(?<![0-9A-Za-z])(?<!\d[.-])(\d(?:[ -]?\d){12,18})(?![0-9A-Za-z]|[-.]\d)/g;

const SINGLE_DIGIT_GROUP_NOISE = /\b\d[ -]\d[ -]\d/;

export function detectCreditCards(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  CARD_CANDIDATE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = CARD_CANDIDATE_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;

    if (SINGLE_DIGIT_GROUP_NOISE.test(matchedValue)) {
      match = CARD_CANDIDATE_PATTERN.exec(text);
      continue;
    }

    const digits = extractDigits(matchedValue);
    if (digits.length < 13 || digits.length > 19) {
      rejected.push({
        entityType: 'credit_card',
        entityLabel: 'Credit Card',
        startIndex,
        endIndex,
        safeDisplayValue: createSafeDisplayValue('credit_card', matchedValue),
        validationStatus: 'REJECTED',
        reason: 'Card digit length outside 13-19 range',
        checksumDetail: {
          candidateDetected: true,
          luhnValid: false,
          statusLabel: 'Rejected',
        },
      });
      match = CARD_CANDIDATE_PATTERN.exec(text);
      continue;
    }

    const luhnValid = validateLuhn(digits);
    if (luhnValid) {
      accepted.push({
        entityType: 'credit_card',
        entityLabel: 'Credit Card',
        detectorSource: 'mandatory',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: digits,
        validationStatus: 'CHECKSUM_VALID',
        confidenceCategory: 'HIGH_RULE_MATCH',
        subCategoryDetail: `${digits.length}-digit card candidate`,
        contextInformation:
          'Luhn checksum valid (verifies digit integrity only, not an active or issued card)',
        checksumDetail: {
          candidateDetected: true,
          luhnValid: true,
          statusLabel: 'Checksum valid',
        },
      });
    } else {
      rejected.push({
        entityType: 'credit_card',
        entityLabel: 'Credit Card',
        startIndex,
        endIndex,
        safeDisplayValue: createSafeDisplayValue('credit_card', matchedValue),
        validationStatus: 'CHECKSUM_INVALID',
        reason: 'Candidate failed Luhn mod-10 checksum validation',
        checksumDetail: {
          candidateDetected: true,
          luhnValid: false,
          statusLabel: 'Checksum invalid',
        },
      });
    }

    match = CARD_CANDIDATE_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
