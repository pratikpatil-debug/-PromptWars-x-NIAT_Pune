import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { INDIAN_STATE_CODES } from './contextHelpers.ts';

/**
 * Matches standard Indian RTO plates (e.g. MH 12 AB 1234, KA01MJ2024)
 * and BH-series plates (e.g. 22 BH 1234 AA).
 */
const STATE_VEHICLE_PATTERN =
  /(?<![A-Za-z0-9])([A-Za-z]{2}[ -]?\d{1,2}[ -]?[A-Za-z]{1,3}[ -]?\d{4})(?![A-Za-z0-9])/g;
const BH_VEHICLE_PATTERN =
  /(?<![A-Za-z0-9])(\d{2}[ -]?BH[ -]?\d{4}[ -]?[A-Za-z]{1,2})(?![A-Za-z0-9])/gi;

export function detectVehicleRegistrations(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  STATE_VEHICLE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = STATE_VEHICLE_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;
    const compact = matchedValue.replace(/[ -]/g, '').toUpperCase();
    const stateCode = compact.slice(0, 2);

    if (INDIAN_STATE_CODES.has(stateCode)) {
      accepted.push({
        entityType: 'vehicle_registration',
        entityLabel: 'Vehicle Reg',
        detectorSource: 'advanced',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: compact,
        validationStatus: 'CONTEXTUAL_CANDIDATE',
        confidenceCategory: 'CONTEXT_DEPENDENT',
        contextInformation: `State RTO code '${stateCode}' registration candidate (not Vahan verified)`,
      });
    }

    match = STATE_VEHICLE_PATTERN.exec(text);
  }

  BH_VEHICLE_PATTERN.lastIndex = 0;
  let bhMatch: RegExpExecArray | null = BH_VEHICLE_PATTERN.exec(text);

  while (bhMatch !== null) {
    const matchedValue = bhMatch[1] ?? bhMatch[0];
    const startIndex = bhMatch.index;
    const endIndex = startIndex + matchedValue.length;
    const compact = matchedValue.replace(/[ -]/g, '').toUpperCase();

    accepted.push({
      entityType: 'vehicle_registration',
      entityLabel: 'Vehicle Reg',
      detectorSource: 'advanced',
      startIndex,
      endIndex,
      matchedValue,
      normalizedIdentityKey: compact,
      validationStatus: 'CONTEXTUAL_CANDIDATE',
      confidenceCategory: 'CONTEXT_DEPENDENT',
      contextInformation: 'Bharat (BH) series vehicle registration candidate',
    });

    bhMatch = BH_VEHICLE_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
