import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { hasSurroundingContext } from './contextHelpers.ts';

/**
 * Matches handle@provider patterns without a TLD dot (distinguishing UPI VPAs from emails).
 */
const UPI_PATTERN =
  /(?<![A-Za-z0-9._%+-])([A-Za-z0-9][A-Za-z0-9._-]{1,48}@[A-Za-z]{2,20})(?![A-Za-z0-9._-])/g;

const KNOWN_UPI_HANDLES = new Set([
  'upi',
  'okaxis',
  'okhdfcbank',
  'okicici',
  'oksbi',
  'ybl',
  'ibl',
  'axl',
  'paytm',
  'apl',
  'sbi',
  'icici',
  'hdfcbank',
  'axisbank',
  'kotak',
  'indus',
  'pnb',
  'boi',
  'federal',
  'barodampay',
  'jio',
  'airtel',
  'slice',
  'jupiteraxis',
  'fbl',
  'pingpay',
  'idfcbank',
  'waaxis',
  'wahdfcbank',
  'waicici',
  'wasbi',
]);

const UPI_CONTEXT_PATTERN = /\b(?:upi|vpa|gpay|phonepe|bhim|paytm|payment\s*id|handle)\b/i;

export function detectUpiIds(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  UPI_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = UPI_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;
    const atIndex = matchedValue.indexOf('@');
    const provider = matchedValue.slice(atIndex + 1).toLowerCase();

    const knownPsp = KNOWN_UPI_HANDLES.has(provider);
    const hasContext = hasSurroundingContext(text, startIndex, endIndex, UPI_CONTEXT_PATTERN, 36, 20);

    if (knownPsp || hasContext) {
      accepted.push({
        entityType: 'upi_id',
        entityLabel: 'UPI ID',
        detectorSource: 'advanced',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: matchedValue.toLowerCase(),
        validationStatus: knownPsp ? 'CONTEXTUAL_CANDIDATE' : 'HEURISTIC_CANDIDATE',
        confidenceCategory: knownPsp ? 'CONTEXT_DEPENDENT' : 'HEURISTIC_LOW',
        contextInformation: knownPsp
          ? `PSP handle '@${provider}' candidate — not externally verified`
          : `Contextual handle '@${provider}' candidate`,
      });
    }

    match = UPI_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
