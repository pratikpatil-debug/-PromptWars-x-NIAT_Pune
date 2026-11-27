import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';

const PAN_PATTERN = /(?<![A-Za-z0-9])([A-Za-z]{5}[0-9]{4}[A-Za-z])(?![A-Za-z0-9])/g;

const STANDARD_PAN_ENTITY_CODES = new Set(['P', 'C', 'H', 'A', 'B', 'G', 'J', 'L', 'F', 'T']);

export function detectPanNumbers(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  PAN_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = PAN_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;
    const upper = matchedValue.toUpperCase();
    const holderCode = upper[3] ?? '';
    const hasStandardHolderCode = STANDARD_PAN_ENTITY_CODES.has(holderCode);

    accepted.push({
      entityType: 'pan',
      entityLabel: 'PAN',
      detectorSource: 'mandatory',
      startIndex,
      endIndex,
      matchedValue,
      normalizedIdentityKey: upper,
      validationStatus: 'FORMAT_MATCH',
      confidenceCategory: hasStandardHolderCode ? 'HIGH_RULE_MATCH' : 'STANDARD_FORMAT',
      contextInformation: hasStandardHolderCode
        ? `PAN-format (holder code '${holderCode}') — format match only, not officially verified`
        : 'PAN 5A-4N-1A format match — not officially verified',
    });

    match = PAN_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
