import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { createSafeDisplayValue } from '../../validators/maskingPreview.ts';
import { isValidIPv4, parseIPv6 } from '../../validators/ipValidator.ts';

const IPV4_CANDIDATE_PATTERN =
  /(?<![0-9A-Za-z.])(\d{1,3}(?:\.\d{1,3}){3})(?![0-9A-Za-z]|\.\d)/g;

const IPV6_CANDIDATE_PATTERN =
  /(?<![0-9A-Za-z:])((?:[0-9A-Fa-f]{0,4}:){2,7}[0-9A-Fa-f]{0,4}(?:\.\d{1,3}){0,3})(?![0-9A-Za-z:])/g;

const TIME_LITERAL_PATTERN = /^\d{1,2}:\d{2}(?::\d{2})?$/;

export function detectIpAddresses(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  // 1. IPv6 first (may contain IPv4-mapped suffix such as ::ffff:192.0.2.128)
  IPV6_CANDIDATE_PATTERN.lastIndex = 0;
  let ipv6Match: RegExpExecArray | null = IPV6_CANDIDATE_PATTERN.exec(text);
  const ipv6Spans: Array<{ start: number; end: number }> = [];

  while (ipv6Match !== null) {
    const matchedValue = ipv6Match[1] ?? ipv6Match[0];
    const startIndex = ipv6Match.index;
    const endIndex = startIndex + matchedValue.length;

    // Ignore clock times (e.g. 14:30:05) or trailing/leading single-colon noise
    if (TIME_LITERAL_PATTERN.test(matchedValue)) {
      ipv6Match = IPV6_CANDIDATE_PATTERN.exec(text);
      continue;
    }

    const parsed = parseIPv6(matchedValue);
    if (parsed.valid && parsed.normalized) {
      ipv6Spans.push({ start: startIndex, end: endIndex });
      accepted.push({
        entityType: 'ip',
        entityLabel: 'IP',
        detectorSource: 'mandatory',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: `ipv6:${parsed.normalized}`,
        validationStatus: 'FORMAT_MATCH',
        confidenceCategory: 'HIGH_RULE_MATCH',
        subCategoryDetail: parsed.compressed ? 'IPv6 (Compressed)' : 'IPv6 (Full)',
        contextInformation: parsed.compressed
          ? 'Version: IPv6 · Compressed notation validated'
          : 'Version: IPv6 · Full 8-group notation validated',
      });
    } else if (matchedValue.includes('::') || matchedValue.split(':').length >= 4) {
      rejected.push({
        entityType: 'ip',
        entityLabel: 'IP',
        startIndex,
        endIndex,
        safeDisplayValue: createSafeDisplayValue('ip', matchedValue),
        validationStatus: 'REJECTED',
        reason: parsed.reason ?? 'Invalid IPv6 structure',
      });
    }

    ipv6Match = IPV6_CANDIDATE_PATTERN.exec(text);
  }

  // 2. IPv4 candidates (skip spans embedded inside a validated IPv6 literal)
  IPV4_CANDIDATE_PATTERN.lastIndex = 0;
  let ipv4Match: RegExpExecArray | null = IPV4_CANDIDATE_PATTERN.exec(text);

  while (ipv4Match !== null) {
    const matchedValue = ipv4Match[1] ?? ipv4Match[0];
    const startIndex = ipv4Match.index;
    const endIndex = startIndex + matchedValue.length;

    const insideValidIPv6 = ipv6Spans.some(
      (span) => startIndex >= span.start && endIndex <= span.end,
    );
    if (insideValidIPv6) {
      ipv4Match = IPV4_CANDIDATE_PATTERN.exec(text);
      continue;
    }

    if (isValidIPv4(matchedValue)) {
      accepted.push({
        entityType: 'ip',
        entityLabel: 'IP',
        detectorSource: 'mandatory',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: `ipv4:${matchedValue}`,
        validationStatus: 'FORMAT_MATCH',
        confidenceCategory: 'HIGH_RULE_MATCH',
        subCategoryDetail: 'IPv4',
        contextInformation: 'Version: IPv4 · Octets validated (0-255)',
      });
    } else {
      rejected.push({
        entityType: 'ip',
        entityLabel: 'IP',
        startIndex,
        endIndex,
        safeDisplayValue: createSafeDisplayValue('ip', matchedValue),
        validationStatus: 'REJECTED',
        reason: 'Invalid IPv4 octet range or leading zero',
      });
    }

    ipv4Match = IPV4_CANDIDATE_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
