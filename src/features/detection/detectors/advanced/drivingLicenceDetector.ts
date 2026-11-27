import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { INDIAN_STATE_CODES } from './contextHelpers.ts';

/**
 * Indian Driving Licence format:
 * <2-letter state><2-digit RTO>[optional space/hyphen]<4-digit year><7 digits>
 */
const DRIVING_LICENCE_PATTERN =
  /(?<![A-Za-z0-9])([A-Za-z]{2}[ -]?\d{2}[ -]?(?:19|20)\d{2}[ -]?\d{7})(?![A-Za-z0-9])/g;

export function detectDrivingLicences(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  DRIVING_LICENCE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = DRIVING_LICENCE_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;
    const compact = matchedValue.replace(/[ -]/g, '').toUpperCase();
    const stateCode = compact.slice(0, 2);
    const year = Number(compact.slice(4, 8));
    const maxYear = new Date().getFullYear();

    if (INDIAN_STATE_CODES.has(stateCode) && year >= 1950 && year <= maxYear) {
      accepted.push({
        entityType: 'driving_licence',
        entityLabel: 'Driving Licence',
        detectorSource: 'advanced',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: compact,
        validationStatus: 'FORMAT_MATCH',
        confidenceCategory: 'STANDARD_FORMAT',
        contextInformation: `State prefix '${stateCode}', issue year ${year} — candidate format only`,
      });
    }

    match = DRIVING_LICENCE_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
