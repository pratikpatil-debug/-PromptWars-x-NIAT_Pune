/**
 * Domain types and architectural boundaries for NULVYRA's client-side
 * PII detection and sanitization platform.
 */

export type PiiCategory =
  | 'email'
  | 'phone'
  | 'ipv4'
  | 'pan'
  | 'aadhaar'
  | 'credit_card';

export type SanitizationMode =
  | 'full_mask'
  | 'partial_mask'
  | 'pseudonymize';

export type SupportedInputFormat = 'raw_text' | 'txt' | 'csv';

export type ValidationStatus =
  | 'pending_engine'
  | 'illustrative_sample'
  | 'luhn_verified'
  | 'pattern_matched';

export interface DetectedEntitySpan {
  id: string;
  category: PiiCategory;
  start: number;
  end: number;
  length: number;
}

export interface CategorySummary {
  category: PiiCategory;
  count: number;
}

export interface SanitizationRequest {
  content: string;
  format: SupportedInputFormat;
  mode: SanitizationMode;
  enabledCategories: ReadonlyArray<PiiCategory>;
}

export interface SanitizationResult {
  sanitizedText: string;
  spans: ReadonlyArray<DetectedEntitySpan>;
  summary: ReadonlyArray<CategorySummary>;
  totalDetected: number;
  mode: SanitizationMode;
}

export interface PlannedCapabilityItem {
  id: string;
  title: string;
  description: string;
  statusLabel: 'Planned';
}

export interface DashboardNavItem {
  id: string;
  label: string;
  description: string;
  to: string;
  available: boolean;
  badgeText?: string;
}

export interface EntityFindingRecord {
  id: string;
  category: PiiCategory;
  categoryLabel: string;
  detectionRef: string;
  maskedPreview: string;
  positionLabel: string;
  sourceLabel: string;
  sessionLabel: string;
  validationStatus: ValidationStatus;
  validationNote: string;
  replacementByMode: Record<SanitizationMode, string>;
  isIllustrative: boolean;
}
