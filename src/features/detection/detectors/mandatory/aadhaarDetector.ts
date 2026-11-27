import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { extractDigits } from '../../validators/luhn.ts';

/**
 * Matches 12-digit Aadhaar-format candidates starting with digits 2-9:
 * - Compact: 234567890123
 * - Grouped (uniform space or hyphen): 2345 6789 0123 | 2345-6789-0123
 */
const AADHAAR_PATTERN =
  /(?<![0-9A-Za-z])(?<!\d[-.])([2-9]\d{3}(?:([ -])\d{4}\2\d{4}|\d{8}))(?![0-9A-Za-z]|[-.]\d)/g;

export function detectAadhaarCandidates(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  AADHAAR_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = AADHAAR_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const separator = match[2];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;

    // Avoid partial matching inside a space-separated 16-digit sequence (e.g., credit cards)
    const charAfter = text[endIndex];
    const afterDigits = text.slice(endIndex + 1, endIndex + 6);
    if (charAfter === ' ' && /^\d{3,4}\b/.test(afterDigits)) {
      match = AADHAAR_PATTERN.exec(text);
      continue;
    }

    const digits = extractDigits(matchedValue);
    if (digits.length !== 12) {
      rejected.push({
        entityType: 'aadhaar',
        entityLabel: 'Aadhaar',
        startIndex,
        endIndex,
        safeDisplayValue: `XXXX XXXX ${digits.slice(-4)}`,
        validationStatus: 'REJECTED',
        reason: 'Normalized digit length is not 12',
      });
    } else {
      const groupingLabel = separator
        ? `Grouped 4-4-4 ('${separator === ' ' ? 'space' : 'hyphen'}')`
        : 'Compact 12-digit';

      accepted.push({
        entityType: 'aadhaar',
        entityLabel: 'Aadhaar',
        detectorSource: 'mandatory',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: digits,
        validationStatus: 'FORMAT_MATCH',
        confidenceCategory: 'STANDARD_FORMAT',
        subCategoryDetail: groupingLabel,
        contextInformation: `${groupingLabel} Aadhaar-format match — format recognition only (not UIDAI verified)`,
      });
    }

    match = AADHAAR_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
