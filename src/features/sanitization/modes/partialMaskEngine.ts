import type { DetectionEntityType } from '../../detection/types/detection.ts';
import { DEFAULT_FULL_MASK_TOKEN } from './fullMaskEngine.ts';
import {
  DEFAULT_PARTIAL_POLICIES,
  validatePartialPolicy,
} from '../policies/maskingPolicyRegistry.ts';
import type { EntityPartialPolicy } from '../types/redaction.ts';

function isAlphaNumeric(char: string): boolean {
  const code = char.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122)
  );
}

function maskTokenKeepAffixes(
  raw: string,
  prefixCount: number,
  suffixCount: number,
  maskChar: string,
  preserveSeparators: boolean,
): string {
  const chars = Array.from(raw);
  const alnumIndices: number[] = [];

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i] ?? '';
    if (isAlphaNumeric(ch)) {
      alnumIndices.push(i);
    }
  }

  // Enforce minimum hiding: never expose all alphanumeric characters
  const totalAlnum = alnumIndices.length;
  if (totalAlnum <= 1) {
    return maskChar.repeat(Math.max(raw.length, 3));
  }

  let safePrefix = Math.min(prefixCount, Math.max(0, totalAlnum - 2));
  let safeSuffix = Math.min(suffixCount, Math.max(0, totalAlnum - safePrefix - 1));
  if (safePrefix + safeSuffix >= totalAlnum) {
    safePrefix = 0;
    safeSuffix = Math.min(safeSuffix, Math.max(0, totalAlnum - 2));
  }

  const keepSet = new Set<number>();
  for (let i = 0; i < safePrefix; i += 1) {
    const idx = alnumIndices[i];
    if (idx !== undefined) {
      keepSet.add(idx);
    }
  }
  for (let i = 0; i < safeSuffix; i += 1) {
    const idx = alnumIndices[totalAlnum - 1 - i];
    if (idx !== undefined) {
      keepSet.add(idx);
    }
  }

  if (preserveSeparators) {
    return chars
      .map((ch, idx) => {
        if (!isAlphaNumeric(ch)) {
          return ch;
        }
        return keepSet.has(idx) ? ch : maskChar;
      })
      .join('');
  }

  return alnumIndices
    .map((idx) => (keepSet.has(idx) ? (chars[idx] ?? maskChar) : maskChar))
    .join('');
}

function maskEmailPartial(raw: string, policy: EntityPartialPolicy): string {
  const atIndex = raw.indexOf('@');
  if (atIndex <= 0) {
    return DEFAULT_FULL_MASK_TOKEN;
  }

  const local = raw.slice(0, atIndex);
  const domain = raw.slice(atIndex + 1);
  const maskChar = policy.maskChar;

  const prefixLen = Math.min(policy.visiblePrefix, Math.max(0, local.length - 1));
  const maskedLocal =
    local.length <= 1
      ? maskChar.repeat(3)
      : `${local.slice(0, prefixLen)}${maskChar.repeat(Math.max(3, local.length - prefixLen))}`;

  if (policy.hideDomain) {
    const lastDot = domain.lastIndexOf('.');
    if (lastDot > 0) {
      const domainBodyLen = Math.max(3, lastDot);
      const tldLen = Math.max(2, domain.length - lastDot - 1);
      return `${maskedLocal}@${maskChar.repeat(domainBodyLen)}.${maskChar.repeat(tldLen)}`;
    }
    return `${maskedLocal}@${maskChar.repeat(Math.max(4, domain.length))}`;
  }

  const lastDot = domain.lastIndexOf('.');
  if (lastDot <= 0) {
    return `${maskedLocal}@${maskChar.repeat(Math.max(4, domain.length))}`;
  }

  const hostPart = domain.slice(0, lastDot);
  const tldPart = domain.slice(lastDot); // includes leading '.'
  const maskedHost =
    hostPart.length <= 1
      ? maskChar.repeat(3)
      : `${hostPart[0]}${maskChar.repeat(Math.max(3, hostPart.length - 1))}`;

  return `${maskedLocal}@${maskedHost}${tldPart}`;
}

function maskUpiPartial(raw: string, policy: EntityPartialPolicy): string {
  const atIndex = raw.indexOf('@');
  if (atIndex <= 0) {
    return DEFAULT_FULL_MASK_TOKEN;
  }

  const handle = raw.slice(0, atIndex);
  const provider = raw.slice(atIndex + 1);
  const maskChar = policy.maskChar;

  const prefixLen = Math.min(policy.visiblePrefix, Math.max(0, handle.length - 1));
  const maskedHandle =
    handle.length <= 1
      ? maskChar.repeat(3)
      : `${handle.slice(0, prefixLen)}${maskChar.repeat(Math.max(3, handle.length - prefixLen))}`;

  if (policy.hideDomain) {
    return `${maskedHandle}@${maskChar.repeat(Math.max(3, provider.length))}`;
  }
  return `${maskedHandle}@${provider}`;
}

function maskPanPartial(raw: string, policy: EntityPartialPolicy): string {
  if (raw.length !== 10) {
    return DEFAULT_FULL_MASK_TOKEN;
  }
  const prefix = policy.visiblePrefix > 0 ? raw.slice(0, policy.visiblePrefix) : '';
  const suffix = policy.visibleSuffix > 0 ? raw.slice(10 - policy.visibleSuffix) : '';
  const hiddenLettersCount = Math.max(0, 5 - policy.visiblePrefix);
  const hiddenDigitsCount = Math.max(0, 4 - Math.max(0, policy.visibleSuffix - 1));

  // Conservative documented format: AB***XXXXF (3 letters masked with *, 4 digits with maskChar)
  return `${prefix}${'*'.repeat(hiddenLettersCount)}${policy.maskChar.repeat(hiddenDigitsCount)}${suffix}`;
}

function maskIpPartial(raw: string, policy: EntityPartialPolicy): string {
  const maskChar = policy.maskChar;
  if (raw.includes(':')) {
    const firstColon = raw.indexOf(':');
    const firstGroup = firstColon > 0 && policy.visiblePrefix > 0 ? raw.slice(0, firstColon) : '';
    const block = maskChar.repeat(4);
    return firstGroup.length > 0
      ? `${firstGroup}:${block}:${block}:${block}`
      : `${block}:${block}:${block}:${block}`;
  }

  const octets = raw.split('.');
  if (octets.length !== 4) {
    return DEFAULT_FULL_MASK_TOKEN;
  }
  const maskOctet = maskChar.repeat(3);
  if (policy.visiblePrefix >= 1) {
    return `${octets[0]}.${maskOctet}.${maskOctet}.${maskOctet}`;
  }
  return `${maskOctet}.${maskOctet}.${maskOctet}.${maskOctet}`;
}

function maskDobPartial(raw: string, policy: EntityPartialPolicy): string {
  const maskChar = policy.maskChar;
  const yearMatch = /\b((?:19|20)\d{2})\b/.exec(raw);
  const year = yearMatch?.[1];
  if (!year) {
    return DEFAULT_FULL_MASK_TOKEN;
  }

  if (/^\d{4}[/-]/.test(raw)) {
    const sep = raw.includes('/') ? '/' : '-';
    return `${year}${sep}${maskChar.repeat(2)}${sep}${maskChar.repeat(2)}`;
  }

  if (raw.includes('/')) {
    return `${maskChar.repeat(2)}/${maskChar.repeat(2)}/${year}`;
  }
  if (raw.includes('-')) {
    return `${maskChar.repeat(2)}-${maskChar.repeat(2)}-${year}`;
  }
  return `${maskChar.repeat(2)} ${maskChar.repeat(3)} ${year}`;
}

function maskPersonPartial(raw: string, policy: EntityPartialPolicy): string {
  const words = raw.trim().split(/\s+/);
  const maskChar = policy.maskChar;
  return words
    .map((word) => {
      if (word.length <= 1) {
        return maskChar;
      }
      return `${word[0]}${maskChar.repeat(Math.max(3, word.length - 1))}`;
    })
    .join(' ');
}

/**
 * Applies entity-specific Partial Mask rules safely. Throws a validation error
 * if an unsafe policy configuration is supplied.
 */
export function applyPartialMask(
  entityType: DetectionEntityType | 'manual',
  rawValue: string,
  policyOverride?: EntityPartialPolicy,
  fullMaskFallbackToken: string = DEFAULT_FULL_MASK_TOKEN,
): string {
  const policy = policyOverride ?? DEFAULT_PARTIAL_POLICIES[entityType];
  if (!policy) {
    return fullMaskFallbackToken;
  }

  const validation = validatePartialPolicy(policy);
  if (!validation.valid) {
    throw new Error(validation.error ?? `Invalid partial mask policy for ${entityType}.`);
  }

  if (policy.useFullMaskOverride || entityType === 'manual' || entityType === 'address') {
    return fullMaskFallbackToken;
  }

  switch (entityType) {
    case 'email':
      return maskEmailPartial(rawValue, policy);
    case 'upi_id':
      return maskUpiPartial(rawValue, policy);
    case 'pan':
      return maskPanPartial(rawValue, policy);
    case 'ip':
      return maskIpPartial(rawValue, policy);
    case 'date_of_birth':
      return maskDobPartial(rawValue, policy);
    case 'person_name':
      return maskPersonPartial(rawValue, policy);
    case 'phone':
    case 'aadhaar':
    case 'credit_card':
    case 'ifsc':
    case 'bank_account':
    case 'passport':
    case 'driving_licence':
    case 'vehicle_registration':
    case 'pin_code':
      return maskTokenKeepAffixes(
        rawValue,
        policy.visiblePrefix,
        policy.visibleSuffix,
        policy.maskChar,
        policy.preserveSeparators,
      );
  }
}
