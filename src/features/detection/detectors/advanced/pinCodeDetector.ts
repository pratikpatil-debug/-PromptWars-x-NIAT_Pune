import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { hasSurroundingContext } from './contextHelpers.ts';

/**
 * Indian postal PIN codes are 6 digits starting with 1-8.
 * Requires postal/address/location context to avoid flagging 6-digit OTPs or IDs.
 */
const PIN_PATTERN = /(?<![0-9A-Za-z])([1-8][0-9]{5})(?![0-9A-Za-z])/g;
const PIN_CONTEXT_PATTERN =
  /\b(?:pin\s*code|pincode|pin|postal|zip|post\s*office|address|pune|mumbai|bengaluru|bangalore|delhi|hyderabad|chennai|kolkata|maharashtra|karnataka|tamil\s*nadu|gujarat|india)\b/i;

export function detectIndianPinCodes(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  PIN_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = PIN_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;

    if (hasSurroundingContext(text, startIndex, endIndex, PIN_CONTEXT_PATTERN, 48, 24)) {
      accepted.push({
        entityType: 'pin_code',
        entityLabel: 'PIN Code',
        detectorSource: 'advanced',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: matchedValue,
        validationStatus: 'CONTEXTUAL_CANDIDATE',
        confidenceCategory: 'CONTEXT_DEPENDENT',
        contextInformation: `Postal zone '${matchedValue[0]}' with address/location context (not locality verified)`,
      });
    }

    match = PIN_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
