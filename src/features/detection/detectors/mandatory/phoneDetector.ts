import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { extractDigits } from '../../validators/luhn.ts';

/**
 * Matches Indian mobile formats:
 * - 10 digits starting with 6-9 (compact, 5-5, or 3-3-4 grouped with space/hyphen)
 * - Optional +91, 91 (with separator), or leading 0 prefix
 */
const INDIAN_PHONE_PATTERN =
  /(?<![0-9A-Za-z+])(?<!\d[-.])((?:\+91[ -]?|91[ -]|0[ -]?)?(?:[6-9]\d{9}|[6-9]\d{4}[ -]\d{5}|[6-9]\d{2}[ -]\d{3}[ -]\d{4}))(?![0-9A-Za-z]|[-.]\d)/g;

export function detectIndianPhones(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  INDIAN_PHONE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = INDIAN_PHONE_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;

    // Prevent matching inside space-grouped longer numeric strings (e.g., 16-digit card sequences)
    const charAfter = text[endIndex];
    const sliceAfter = text.slice(endIndex + 1, endIndex + 6);
    if (charAfter === ' ' && /^\d{3,5}\b/.test(sliceAfter)) {
      match = INDIAN_PHONE_PATTERN.exec(text);
      continue;
    }

    const digits = extractDigits(matchedValue);
    const localTen = digits.slice(-10);

    if (localTen.length !== 10 || !/^[6-9]/.test(localTen)) {
      rejected.push({
        entityType: 'phone',
        entityLabel: 'Phone',
        startIndex,
        endIndex,
        safeDisplayValue: `******${digits.slice(-4)}`,
        validationStatus: 'REJECTED',
        reason: 'Does not match 10-digit Indian mobile range ([6-9]xxxxxxxxx)',
      });
    } else {
      const hasCountryCode =
        matchedValue.startsWith('+91') ||
        (digits.length === 12 && digits.startsWith('91'));
      const hasLeadingZero = !hasCountryCode && digits.length === 11 && digits.startsWith('0');

      accepted.push({
        entityType: 'phone',
        entityLabel: 'Phone',
        detectorSource: 'mandatory',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: `+91${localTen}`,
        validationStatus: 'FORMAT_MATCH',
        confidenceCategory: hasCountryCode ? 'HIGH_RULE_MATCH' : 'STANDARD_FORMAT',
        contextInformation: hasCountryCode
          ? 'Region: IN (+91 country prefix)'
          : hasLeadingZero
            ? 'Region: IN (leading 0 national format)'
            : 'Region: IN (10-digit mobile format)',
      });
    }

    match = INDIAN_PHONE_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
