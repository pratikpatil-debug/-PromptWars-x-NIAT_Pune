import type {
  DashboardNavItem,
  PiiCategory,
  PlannedCapabilityItem,
  SanitizationMode,
} from '../types/sanitization';

export const ROUTES = {
  home: '/',
  dashboard: '/app',
  sanitize: '/app/sanitize',
  activity: '/app/activity',
  settings: '/app/settings',
} as const;

export const BRAND = {
  name: 'NULVYRA',
  tagline: 'YOUR IDENTITY STAYS YOURS.',
  displayTagline: 'Your Identity Stays Yours.',
  supportingHeadline: 'DETECT. PROTECT. SANITIZE.',
  shortDescription:
    'Identify and sanitize sensitive personal information before sharing your documents or raw text. NULVYRA is designed around privacy-first browser processing.',
  stageLabel: 'Dashboard Workspace',
  appVersion: '0.1.0',
} as const;

export const TRUST_PRINCIPLES: ReadonlyArray<{
  id: string;
  label: string;
  detail: string;
}> = [
  {
    id: 'privacy-first',
    label: 'Privacy-first architecture',
    detail: 'Built around local browser execution boundaries',
  },
  {
    id: 'local-design',
    label: 'Local browser processing design',
    detail: 'No external AI APIs or remote document queues',
  },
  {
    id: 'transparent',
    label: 'Transparent sanitization workflow',
    detail: 'Explicit modes and deterministic entity rules',
  },
  {
    id: 'user-review',
    label: 'User review before export',
    detail: 'Side-by-side inspection prior to file download',
  },
];

export const SENSITIVE_ENTITY_TYPES: ReadonlyArray<{
  id: PiiCategory;
  label: string;
  sampleFormat: string;
}> = [
  { id: 'email', label: 'Email addresses', sampleFormat: 'demo@example.test' },
  { id: 'phone', label: 'Phone numbers', sampleFormat: '+91 00000 00000' },
  { id: 'ipv4', label: 'IP addresses', sampleFormat: '192.0.2.14' },
  { id: 'pan', label: 'PAN-format identifiers', sampleFormat: 'ABCDE0000F' },
  { id: 'aadhaar', label: 'Aadhaar-format identifiers', sampleFormat: '0000 0000 0000' },
  { id: 'credit_card', label: 'Credit card candidates', sampleFormat: '0000-0000-0000-0000' },
];

export const WORKFLOW_STEPS: ReadonlyArray<{
  step: string;
  title: string;
  description: string;
}> = [
  {
    step: '01',
    title: 'ADD YOUR CONTENT.',
    description:
      'Paste raw text directly or choose a supported TXT or CSV document inside your local workspace.',
  },
  {
    step: '02',
    title: 'DETECT AND SANITIZE.',
    description:
      'Identify supported sensitive entities and apply Full Mask, Partial Mask, or Consistent Pseudonymization.',
  },
  {
    step: '03',
    title: 'REVIEW AND EXPORT.',
    description:
      'Review the sanitized result alongside original content before downloading your output.',
  },
];

export const PLANNED_PII_CATEGORIES: ReadonlyArray<PlannedCapabilityItem> = [
  {
    id: 'email',
    title: 'Email Addresses',
    description: 'Standard email formats across multi-entity text blocks.',
    statusLabel: 'Planned',
  },
  {
    id: 'phone',
    title: 'Phone Numbers',
    description: 'Indian mobile numbers with optional country codes and separators.',
    statusLabel: 'Planned',
  },
  {
    id: 'ipv4',
    title: 'IP Addresses',
    description: 'IPv4 octet validation with boundary checks.',
    statusLabel: 'Planned',
  },
  {
    id: 'pan',
    title: 'Indian PAN',
    description: '10-character alphanumeric PAN structure validation.',
    statusLabel: 'Planned',
  },
  {
    id: 'aadhaar',
    title: 'Aadhaar-Format Numbers',
    description: '12-digit identifier patterns with optional spacing or hyphens.',
    statusLabel: 'Planned',
  },
  {
    id: 'credit_card',
    title: 'Credit Card Numbers',
    description: 'Candidate digit extraction paired with Luhn checksum validation.',
    statusLabel: 'Planned',
  },
];

export const PLANNED_REDACTION_MODES: ReadonlyArray<{
  id: SanitizationMode;
  title: string;
  description: string;
  example: string;
}> = [
  {
    id: 'full_mask',
    title: 'Full Mask',
    description: 'Replaces each matched entity with an explicit [REDACTED] marker.',
    example: '[REDACTED]',
  },
  {
    id: 'partial_mask',
    title: 'Partial Mask',
    description: 'Preserves minimal recognizable structure while obscuring sensitive characters.',
    example: 'd***@example.test',
  },
  {
    id: 'pseudonymize',
    title: 'Consistent Pseudonymization',
    description: 'Assigns stable per-entity placeholders across repeated occurrences.',
    example: 'EMAIL_01',
  },
];

export const DASHBOARD_NAV_ITEMS: ReadonlyArray<DashboardNavItem> = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'Monitor workspace status and launch quick sanitization tasks',
    to: ROUTES.dashboard,
    available: true,
  },
  {
    id: 'sanitization',
    label: 'Sanitization',
    description: 'Review, classify and sanitize sensitive information',
    to: ROUTES.sanitize,
    available: true,
  },
  {
    id: 'activity',
    label: 'Activity & History',
    description: 'Inspect privacy-preserving processing timelines and export events',
    to: ROUTES.activity,
    available: true,
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Configure browser privacy, appearance, and accessibility preferences',
    to: ROUTES.settings,
    available: true,
  },
];

/**
 * Explicitly labelled ILLUSTRATIVE DEMO DATA for chart design preview when no real scan has run.
 * Never presented as real user scans or validated engine output.
 */
export const ILLUSTRATIVE_DISTRIBUTION_DEMO: ReadonlyArray<{
  category: PiiCategory;
  label: string;
  sampleCount: number;
  sharePercent: number;
}> = [
  { category: 'email', label: 'Email', sampleCount: 4, sharePercent: 33 },
  { category: 'phone', label: 'Phone', sampleCount: 2, sharePercent: 17 },
  { category: 'ipv4', label: 'IPv4', sampleCount: 2, sharePercent: 17 },
  { category: 'pan', label: 'PAN', sampleCount: 1, sharePercent: 8 },
  { category: 'aadhaar', label: 'Aadhaar', sampleCount: 2, sharePercent: 17 },
  { category: 'credit_card', label: 'Card Candidate', sampleCount: 1, sharePercent: 8 },
];
