export type MandatoryEntityType =
  | 'email'
  | 'phone'
  | 'ip'
  | 'pan'
  | 'aadhaar'
  | 'credit_card';

export type AdvancedEntityType =
  | 'upi_id'
  | 'ifsc'
  | 'bank_account'
  | 'passport'
  | 'driving_licence'
  | 'vehicle_registration'
  | 'pin_code'
  | 'date_of_birth'
  | 'address'
  | 'person_name';

export type DetectionEntityType = MandatoryEntityType | AdvancedEntityType;

export type DetectionValidationStatus =
  | 'FORMAT_MATCH'
  | 'CHECKSUM_VALID'
  | 'CHECKSUM_INVALID'
  | 'CONTEXTUAL_CANDIDATE'
  | 'HEURISTIC_CANDIDATE'
  | 'UNVERIFIED'
  | 'REJECTED';

export type ConfidenceCategory =
  | 'HIGH_RULE_MATCH'
  | 'STANDARD_FORMAT'
  | 'CONTEXT_DEPENDENT'
  | 'HEURISTIC_LOW'
  | 'REJECTED';

export type DetectionSource = 'mandatory' | 'advanced';

export type DetectionPreset = 'essential_pii' | 'advanced_india';

export interface ChecksumDetail {
  candidateDetected: boolean;
  luhnValid: boolean;
  statusLabel: 'Checksum valid' | 'Checksum invalid' | 'Candidate only' | 'Rejected';
}

export interface SuppressedCandidate {
  entityType: DetectionEntityType;
  startIndex: number;
  endIndex: number;
  reason: string;
}

export interface RawCandidateMatch {
  entityType: DetectionEntityType;
  entityLabel: string;
  detectorSource: DetectionSource;
  startIndex: number;
  endIndex: number;
  matchedValue: string;
  normalizedIdentityKey: string;
  validationStatus: DetectionValidationStatus;
  confidenceCategory: ConfidenceCategory;
  contextInformation?: string;
  checksumDetail?: ChecksumDetail;
  subCategoryDetail?: string;
}

export interface DetectedEntity {
  id: string;
  entityType: DetectionEntityType;
  entityLabel: string;
  detectorSource: DetectionSource;
  startIndex: number;
  endIndex: number;
  length: number;
  lineNumber: number;
  columnStart: number;
  matchedValue: string;
  safeDisplayValue: string;
  validationStatus: DetectionValidationStatus;
  confidenceCategory: ConfidenceCategory;
  normalizedIdentityKey: string;
  occurrenceIndex: number;
  occurrenceTotal: number;
  contextInformation?: string;
  checksumDetail?: ChecksumDetail;
  subCategoryDetail?: string;
  suppressedCandidates?: ReadonlyArray<SuppressedCandidate>;
}

export interface RejectedCandidate {
  id: string;
  entityType: DetectionEntityType;
  entityLabel: string;
  startIndex: number;
  endIndex: number;
  safeDisplayValue: string;
  validationStatus: DetectionValidationStatus;
  reason: string;
  checksumDetail?: ChecksumDetail;
}

export interface DuplicateGroup {
  groupKey: string;
  entityType: DetectionEntityType;
  entityLabel: string;
  safeDisplayValue: string;
  occurrenceCount: number;
  entityIds: ReadonlyArray<string>;
}

export interface CategoryCounts {
  uniqueCount: number;
  totalCount: number;
}

export interface DetectionOptions {
  preset: DetectionPreset;
  enabledAdvancedCategories?: ReadonlyArray<AdvancedEntityType>;
  maxInputLength?: number;
}

export interface DetectionEngineResult {
  entities: ReadonlyArray<DetectedEntity>;
  rejectedCandidates: ReadonlyArray<RejectedCandidate>;
  duplicateGroups: ReadonlyArray<DuplicateGroup>;
  summaryByCategory: Partial<Record<DetectionEntityType, CategoryCounts>>;
  totalOccurrences: number;
  uniqueEntities: number;
  durationMs: number;
  scannedLength: number;
  inputExceededLimit: boolean;
  warnings: ReadonlyArray<string>;
  presetUsed: DetectionPreset;
  enabledAdvancedCategories: ReadonlyArray<AdvancedEntityType>;
}

export interface DetectorDescriptor {
  id: DetectionEntityType;
  label: string;
  source: DetectionSource;
  summary: string;
  limitationNote: string;
}

export interface DetectorRunOutput {
  accepted: RawCandidateMatch[];
  rejected: Array<Omit<RejectedCandidate, 'id'>>;
}
