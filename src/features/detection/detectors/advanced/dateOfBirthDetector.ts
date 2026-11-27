import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { createSafeDisplayValue } from '../../validators/maskingPreview.ts';
import { isValidCalendarDate } from '../../validators/dateValidator.ts';
import { hasPrecedingContext } from './contextHelpers.ts';

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const DOB_CONTEXT_PATTERN =
  /\b(?:dob|d\.o\.b\.?|date\s*of\s*birth|birth\s*date|born\s*(?:on)?|birthday)\b(?:\s*\([^)]{1,20}\)|\s+[A-Za-z]{1,16}){0,2}[\s:=-]*$/i;

const DATE_PATTERN =
  /(?<![0-9A-Za-z])(\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{1,2}[ -](?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]{0,9}[ ,-]{1,3}\d{4})(?![0-9A-Za-z])/gi;

function parseDateParts(raw: string): {
  day: number;
  month: number;
  year: number;
  ambiguousNumeric: boolean;
} | null {
  const isoMatch = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(raw);
  if (isoMatch) {
    return {
      year: Number(isoMatch[1]),
      month: Number(isoMatch[2]),
      day: Number(isoMatch[3]),
      ambiguousNumeric: false,
    };
  }

  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(raw);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    return {
      day: first,
      month: second,
      year,
      ambiguousNumeric: first <= 12 && second <= 12 && first !== second,
    };
  }

  const namedMatch = /^(\d{1,2})[ -]([A-Za-z]+)[ ,-]+(\d{4})$/.exec(raw);
  if (namedMatch) {
    const day = Number(namedMatch[1]);
    const monthKey = (namedMatch[2] ?? '').toLowerCase();
    const month = MONTH_MAP[monthKey];
    const year = Number(namedMatch[3]);
    if (!month) {
      return null;
    }
    return { day, month, year, ambiguousNumeric: false };
  }

  return null;
}

export function detectDatesOfBirth(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  DATE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = DATE_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;

    if (!hasPrecedingContext(text, startIndex, DOB_CONTEXT_PATTERN, 42)) {
      match = DATE_PATTERN.exec(text);
      continue;
    }

    const parts = parseDateParts(matchedValue);
    if (!parts || !isValidCalendarDate(parts.day, parts.month, parts.year)) {
      rejected.push({
        entityType: 'date_of_birth',
        entityLabel: 'Date of Birth',
        startIndex,
        endIndex,
        safeDisplayValue: createSafeDisplayValue('date_of_birth', matchedValue),
        validationStatus: 'REJECTED',
        reason: 'Impossible calendar date or year outside 1900–present bounds',
      });
    } else {
      const isoKey = `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
      accepted.push({
        entityType: 'date_of_birth',
        entityLabel: 'Date of Birth',
        detectorSource: 'advanced',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: isoKey,
        validationStatus: 'CONTEXTUAL_CANDIDATE',
        confidenceCategory: 'CONTEXT_DEPENDENT',
        contextInformation: parts.ambiguousNumeric
          ? 'DOB label context · Ambiguous DD/MM vs MM/DD numeric order'
          : 'DOB label context · Valid calendar date (contextual match only)',
      });
    }

    match = DATE_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
