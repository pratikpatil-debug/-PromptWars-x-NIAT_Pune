import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';

const EMAIL_PATTERN =
  /(?<![A-Za-z0-9._%+-])[A-Za-z0-9][A-Za-z0-9._%+-]{0,63}@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}(?![A-Za-z0-9_%+-]|\.[A-Za-z0-9]|\.\.)/g;

export function detectEmails(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  EMAIL_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = EMAIL_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;
    const atIndex = matchedValue.indexOf('@');
    const localPart = matchedValue.slice(0, atIndex);
    const domainPart = matchedValue.slice(atIndex + 1);

    if (
      localPart.length > 64 ||
      domainPart.length > 253 ||
      localPart.startsWith('.') ||
      localPart.endsWith('.') ||
      matchedValue.includes('..')
    ) {
      rejected.push({
        entityType: 'email',
        entityLabel: 'Email',
        startIndex,
        endIndex,
        safeDisplayValue: '[rejected-email-format]',
        validationStatus: 'REJECTED',
        reason: 'Malformed email dot placement or exceeding RFC length bounds',
      });
    } else {
      accepted.push({
        entityType: 'email',
        entityLabel: 'Email',
        detectorSource: 'mandatory',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: matchedValue.toLowerCase(),
        validationStatus: 'FORMAT_MATCH',
        confidenceCategory: 'STANDARD_FORMAT',
        contextInformation: `Domain: ${domainPart.toLowerCase()} (format match only)`,
      });
    }

    match = EMAIL_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
