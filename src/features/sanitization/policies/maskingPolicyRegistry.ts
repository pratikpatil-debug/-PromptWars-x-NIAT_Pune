import type { DetectionEntityType } from '../../detection/types/detection.ts';
import type { EntityPartialPolicy, PartialMaskPolicyMap } from '../types/redaction.ts';

export const DEFAULT_PARTIAL_POLICIES: PartialMaskPolicyMap = {
  email: {
    entityType: 'email',
    visiblePrefix: 1,
    visibleSuffix: 0,
    maskChar: '*',
    preserveSeparators: true,
    hideDomain: false,
    useFullMaskOverride: false,
    minHiddenChars: 3,
    description: 'Keeps first local character and masks domain label (d***@e*******.test).',
  },
  phone: {
    entityType: 'phone',
    visiblePrefix: 0,
    visibleSuffix: 4,
    maskChar: 'X',
    preserveSeparators: true,
    useFullMaskOverride: false,
    minHiddenChars: 6,
    description: 'Reveals only the final 4 digits while masking preceding digits.',
  },
  ip: {
    entityType: 'ip',
    visiblePrefix: 1,
    visibleSuffix: 0,
    maskChar: 'X',
    preserveSeparators: true,
    useFullMaskOverride: false,
    minHiddenChars: 6,
    description: 'IPv4 preserves first octet (192.XXX.XXX.XXX); IPv6 masks trailing groups.',
  },
  pan: {
    entityType: 'pan',
    visiblePrefix: 2,
    visibleSuffix: 1,
    maskChar: 'X',
    preserveSeparators: false,
    useFullMaskOverride: false,
    minHiddenChars: 7,
    description: 'Conservative PAN mask revealing 2 prefix and 1 suffix chars (AB***XXXXF).',
  },
  aadhaar: {
    entityType: 'aadhaar',
    visiblePrefix: 0,
    visibleSuffix: 4,
    maskChar: 'X',
    preserveSeparators: true,
    useFullMaskOverride: false,
    minHiddenChars: 8,
    description: 'Reveals only the final 4 digits (XXXX XXXX 9012).',
  },
  credit_card: {
    entityType: 'credit_card',
    visiblePrefix: 0,
    visibleSuffix: 4,
    maskChar: 'X',
    preserveSeparators: true,
    useFullMaskOverride: false,
    minHiddenChars: 9,
    description: 'Reveals only the final 4 digits (XXXX-XXXX-XXXX-3456).',
  },
  upi_id: {
    entityType: 'upi_id',
    visiblePrefix: 1,
    visibleSuffix: 0,
    maskChar: '*',
    preserveSeparators: true,
    hideDomain: false,
    useFullMaskOverride: false,
    minHiddenChars: 3,
    description: 'Masks user handle while optionally masking the PSP suffix.',
  },
  ifsc: {
    entityType: 'ifsc',
    visiblePrefix: 2,
    visibleSuffix: 0,
    maskChar: 'X',
    preserveSeparators: false,
    useFullMaskOverride: false,
    minHiddenChars: 8,
    description: 'Minimizes branch disclosure by hiding the trailing branch identifier.',
  },
  bank_account: {
    entityType: 'bank_account',
    visiblePrefix: 0,
    visibleSuffix: 4,
    maskChar: 'X',
    preserveSeparators: false,
    useFullMaskOverride: false,
    minHiddenChars: 5,
    description: 'Preserves only the final 4 digits for candidate account references.',
  },
  passport: {
    entityType: 'passport',
    visiblePrefix: 0,
    visibleSuffix: 2,
    maskChar: 'X',
    preserveSeparators: false,
    useFullMaskOverride: false,
    minHiddenChars: 6,
    description: 'Conservative suffix-only partial mask (XXXXXX67).',
  },
  driving_licence: {
    entityType: 'driving_licence',
    visiblePrefix: 0,
    visibleSuffix: 4,
    maskChar: 'X',
    preserveSeparators: true,
    useFullMaskOverride: false,
    minHiddenChars: 8,
    description: 'Conservative suffix-only mask preserving spacing/hyphens.',
  },
  vehicle_registration: {
    entityType: 'vehicle_registration',
    visiblePrefix: 0,
    visibleSuffix: 2,
    maskChar: 'X',
    preserveSeparators: true,
    useFullMaskOverride: false,
    minHiddenChars: 6,
    description: 'Masks state, RTO, and series characters, keeping only trailing 2 digits.',
  },
  pin_code: {
    entityType: 'pin_code',
    visiblePrefix: 0,
    visibleSuffix: 2,
    maskChar: 'X',
    preserveSeparators: false,
    useFullMaskOverride: true,
    minHiddenChars: 4,
    description: 'Defaults to Full Mask ([REDACTED]) in Partial Mask mode.',
  },
  date_of_birth: {
    entityType: 'date_of_birth',
    visiblePrefix: 0,
    visibleSuffix: 4,
    maskChar: 'X',
    preserveSeparators: true,
    useFullMaskOverride: false,
    minHiddenChars: 4,
    description: 'Masks day and month while retaining only the 4-digit year.',
  },
  address: {
    entityType: 'address',
    visiblePrefix: 0,
    visibleSuffix: 0,
    maskChar: '*',
    preserveSeparators: false,
    useFullMaskOverride: true,
    minHiddenChars: 6,
    description: 'Defaults to Full Mask ([REDACTED]) for heuristic address spans.',
  },
  person_name: {
    entityType: 'person_name',
    visiblePrefix: 1,
    visibleSuffix: 0,
    maskChar: '*',
    preserveSeparators: true,
    useFullMaskOverride: true,
    minHiddenChars: 2,
    description: 'Defaults to Full Mask ([REDACTED]); optional initial-only policy on review.',
  },
  manual: {
    entityType: 'manual',
    visiblePrefix: 0,
    visibleSuffix: 0,
    maskChar: '*',
    preserveSeparators: false,
    useFullMaskOverride: true,
    minHiddenChars: 1,
    description: 'Manual selections default to Full Mask ([REDACTED]).',
  },
};

const PARTIAL_POLICY_KEYS: ReadonlyArray<DetectionEntityType | 'manual'> = [
  'email',
  'phone',
  'ip',
  'pan',
  'aadhaar',
  'credit_card',
  'upi_id',
  'ifsc',
  'bank_account',
  'passport',
  'driving_licence',
  'vehicle_registration',
  'pin_code',
  'date_of_birth',
  'address',
  'person_name',
  'manual',
];

export function clonePartialPolicies(
  source: PartialMaskPolicyMap = DEFAULT_PARTIAL_POLICIES,
): PartialMaskPolicyMap {
  const clone: PartialMaskPolicyMap = { ...source };
  for (const key of PARTIAL_POLICY_KEYS) {
    clone[key] = { ...source[key] };
  }
  return clone;
}

export function cloneDefaultPartialPolicies(): PartialMaskPolicyMap {
  return clonePartialPolicies(DEFAULT_PARTIAL_POLICIES);
}

export interface PolicyValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Prevents unsafe partial-mask policies that could accidentally expose too
 * many characters or inject unsafe mask symbols.
 */
export function validatePartialPolicy(policy: EntityPartialPolicy): PolicyValidationResult {
  if (policy.maskChar !== '*' && policy.maskChar !== 'X') {
    return { valid: false, error: 'Mask character must be "*" or "X".' };
  }

  if (
    !Number.isInteger(policy.visiblePrefix) ||
    !Number.isInteger(policy.visibleSuffix) ||
    policy.visiblePrefix < 0 ||
    policy.visibleSuffix < 0
  ) {
    return { valid: false, error: 'Visible prefix and suffix counts cannot be negative.' };
  }

  if (policy.visiblePrefix > 4 || policy.visibleSuffix > 4) {
    return {
      valid: false,
      error: 'Minimum masking safeguard limits visible prefix and suffix to at most 4 characters.',
    };
  }

  if (
    (policy.entityType === 'phone' ||
      policy.entityType === 'aadhaar' ||
      policy.entityType === 'credit_card') &&
    policy.visiblePrefix + policy.visibleSuffix > 4
  ) {
    return {
      valid: false,
      error: `${policy.entityType} partial policy cannot expose more than 4 total characters.`,
    };
  }

  if (policy.entityType === 'pan' && policy.visiblePrefix + policy.visibleSuffix > 4) {
    return {
      valid: false,
      error: 'PAN partial policy cannot expose more than 4 characters.',
    };
  }

  if (policy.entityType === 'pin_code' && policy.visiblePrefix + policy.visibleSuffix > 2) {
    return {
      valid: false,
      error: 'PIN Code partial policy cannot expose more than 2 characters.',
    };
  }

  return { valid: true };
}
