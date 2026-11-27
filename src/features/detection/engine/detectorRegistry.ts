import type {
  AdvancedEntityType,
  DetectorDescriptor,
  MandatoryEntityType,
} from '../types/detection.ts';

export const MANDATORY_DETECTOR_DESCRIPTORS: ReadonlyArray<
  DetectorDescriptor & { id: MandatoryEntityType }
> = [
  {
    id: 'email',
    label: 'Email',
    source: 'mandatory',
    summary: 'Standard email address patterns with punctuation boundary protection.',
    limitationNote: 'Format recognition only — does not verify inbox deliverability.',
  },
  {
    id: 'phone',
    label: 'Phone',
    source: 'mandatory',
    summary: 'Indian mobile numbers with optional +91 / 0 prefixes and separators.',
    limitationNote: 'Regional IN format match only — does not confirm active SIM registration.',
  },
  {
    id: 'ip',
    label: 'IP',
    source: 'mandatory',
    summary: 'Strict IPv4 octet validation (0–255) and full/compressed IPv6 parsing.',
    limitationNote: 'Syntax validation only — private/reserved IPs are included when valid.',
  },
  {
    id: 'pan',
    label: 'PAN',
    source: 'mandatory',
    summary: 'Case-insensitive 10-character Indian PAN pattern (5A-4N-1A).',
    limitationNote: 'Pattern match only — never connects to external tax verification APIs.',
  },
  {
    id: 'aadhaar',
    label: 'Aadhaar',
    source: 'mandatory',
    summary: '12-digit compact and grouped Aadhaar-format identifiers starting 2–9.',
    limitationNote: 'Format recognition only — does not validate UIDAI authenticity.',
  },
  {
    id: 'credit_card',
    label: 'Credit Card',
    source: 'mandatory',
    summary: '13–19 digit payment candidates verified with the local Luhn mod-10 checksum.',
    limitationNote: 'Luhn validity confirms digit integrity only, never card activation.',
  },
];

export const ADVANCED_DETECTOR_DESCRIPTORS: ReadonlyArray<
  DetectorDescriptor & { id: AdvancedEntityType }
> = [
  {
    id: 'upi_id',
    label: 'UPI ID',
    source: 'advanced',
    summary: 'UPI VPA handles (e.g., handle@okaxis, user@ybl) distinct from emails.',
    limitationNote: 'Candidate match only; unknown handles rely on surrounding UPI keywords.',
  },
  {
    id: 'ifsc',
    label: 'IFSC',
    source: 'advanced',
    summary: '11-character Indian bank branch IFSC structure (4 letters + 0 + 6 chars).',
    limitationNote: 'Format match only — branch existence is not verified externally.',
  },
  {
    id: 'bank_account',
    label: 'Bank Account',
    source: 'advanced',
    summary: '9–18 digit numbers anchored to nearby bank/account field labels.',
    limitationNote: 'Contextual candidate — unlabelled numeric strings are ignored.',
  },
  {
    id: 'passport',
    label: 'Passport',
    source: 'advanced',
    summary: 'Indian passport 1-letter + 7-digit pattern with optional context boost.',
    limitationNote: 'Format/heuristic candidate — may match similarly shaped reference codes.',
  },
  {
    id: 'driving_licence',
    label: 'Driving Licence',
    source: 'advanced',
    summary: 'State RTO prefix + issue year + 7-digit Indian driving licence patterns.',
    limitationNote: 'Format candidate only — regional spacing variants outside standard forms may miss.',
  },
  {
    id: 'vehicle_registration',
    label: 'Vehicle Reg',
    source: 'advanced',
    summary: 'State RTO plates (e.g., MH 12 AB 1234) and BH-series registration formats.',
    limitationNote: 'Candidate pattern only — not verified against transport registries.',
  },
  {
    id: 'pin_code',
    label: 'PIN Code',
    source: 'advanced',
    summary: '6-digit Indian postal PIN codes (1–8 prefix) with address/postal context.',
    limitationNote: 'Contextual candidate — locality matching requires an external dataset.',
  },
  {
    id: 'date_of_birth',
    label: 'Date of Birth',
    source: 'advanced',
    summary: 'Calendar-validated dates paired with DOB labels (rejects invalid dates).',
    limitationNote: 'Contextual only; ambiguous DD/MM vs MM/DD dates are flagged for review.',
  },
  {
    id: 'address',
    label: 'Address',
    source: 'advanced',
    summary: 'Conservative heuristic for labeled addresses or street + PIN lines.',
    limitationNote: 'Heuristic candidate — manual review required; free-form prose may miss.',
  },
  {
    id: 'person_name',
    label: 'Person Name',
    source: 'advanced',
    summary: 'Experimental opt-in heuristic for labeled person fields and honorifics.',
    limitationNote: 'Experimental heuristic — unlabelled names in free prose are not targeted.',
  },
];

export const ALL_ADVANCED_TYPES: ReadonlyArray<AdvancedEntityType> =
  ADVANCED_DETECTOR_DESCRIPTORS.map((d) => d.id);

export const DEFAULT_ADVANCED_ENABLED: ReadonlyArray<AdvancedEntityType> = [
  'upi_id',
  'ifsc',
  'bank_account',
  'passport',
  'driving_licence',
  'vehicle_registration',
  'pin_code',
  'date_of_birth',
  'address',
];

/**
 * Comprehensive 100% synthetic test fixture covering mandatory, advanced, duplicate,
 * Luhn-valid/invalid, and boundary cases for the NULVYRA Synthetic Sample Data Lab.
 */
export const SYNTHETIC_MULTI_PII_SAMPLE = [
  'NULVYRA Synthetic Detection Sample — Case #DEMO-501',
  'Name: Aarav Sharma',
  'Primary Contact: demo@example.test',
  'Secondary Notice: Follow up with demo@example.test before closing.',
  'Mobile: +91 98765 43210 (Alt: 9876543210)',
  'Client IPv4: 192.0.2.44 | Invalid IPv4 noise: 999.10.1.1',
  'Gateway IPv6: 2001:db8:85a3::8a2e:370:7334',
  'Tax PAN: ABCDE1234F',
  'Aadhaar-format: 2345 6789 0123',
  'Card (Luhn-valid test): 4111-1111-1111-1111',
  'Card (Luhn-invalid noise): 4111-1111-1111-1112',
  'UPI Handle: aarav.demo@okaxis',
  'Bank Account: 12345678901234 | IFSC: SBIN0001234',
  'Passport: K1234567 | DL: MH12 20200012345 | Vehicle: MH 12 AB 1234',
  'DOB: 14/08/1996 | Invalid DOB noise: 31/02/1996',
  'PIN Code: 560001',
  'Address: Flat 402, Ember Enclave, Baner Road, Pune 411045',
].join('\n');
