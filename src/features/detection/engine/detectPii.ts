import { detectEmails } from '../detectors/mandatory/emailDetector.ts';
import { detectIndianPhones } from '../detectors/mandatory/phoneDetector.ts';
import { detectIpAddresses } from '../detectors/mandatory/ipDetector.ts';
import { detectPanNumbers } from '../detectors/mandatory/panDetector.ts';
import { detectAadhaarCandidates } from '../detectors/mandatory/aadhaarDetector.ts';
import { detectCreditCards } from '../detectors/mandatory/creditCardDetector.ts';

import { detectUpiIds } from '../detectors/advanced/upiDetector.ts';
import { detectIfscCodes } from '../detectors/advanced/ifscDetector.ts';
import { detectBankAccountCandidates } from '../detectors/advanced/bankAccountDetector.ts';
import { detectIndianPassports } from '../detectors/advanced/passportDetector.ts';
import { detectDrivingLicences } from '../detectors/advanced/drivingLicenceDetector.ts';
import { detectVehicleRegistrations } from '../detectors/advanced/vehicleRegistrationDetector.ts';
import { detectIndianPinCodes } from '../detectors/advanced/pinCodeDetector.ts';
import { detectDatesOfBirth } from '../detectors/advanced/dateOfBirthDetector.ts';
import { detectAddressCandidates } from '../detectors/advanced/addressDetector.ts';
import { detectPersonNameCandidates } from '../detectors/advanced/personNameDetector.ts';

import { groupDetectedEntities } from '../grouping/duplicateGrouper.ts';
import { resolveOverlappingCandidates } from '../overlap/overlapResolver.ts';
import type {
  AdvancedEntityType,
  DetectionEngineResult,
  DetectionOptions,
  DetectorRunOutput,
  RawCandidateMatch,
  RejectedCandidate,
} from '../types/detection.ts';

export const DEFAULT_MAX_SCAN_LENGTH = 250_000;

type DetectorFn = (text: string) => DetectorRunOutput;

const MANDATORY_DETECTORS: ReadonlyArray<DetectorFn> = [
  detectEmails,
  detectIndianPhones,
  detectIpAddresses,
  detectPanNumbers,
  detectAadhaarCandidates,
  detectCreditCards,
];

const ADVANCED_DETECTOR_MAP: Record<AdvancedEntityType, DetectorFn> = {
  upi_id: detectUpiIds,
  ifsc: detectIfscCodes,
  bank_account: detectBankAccountCandidates,
  passport: detectIndianPassports,
  driving_licence: detectDrivingLicences,
  vehicle_registration: detectVehicleRegistrations,
  pin_code: detectIndianPinCodes,
  date_of_birth: detectDatesOfBirth,
  address: detectAddressCandidates,
  person_name: detectPersonNameCandidates,
};

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function createEmptyResult(
  options: DetectionOptions,
  enabledAdvanced: ReadonlyArray<AdvancedEntityType>,
  warnings: ReadonlyArray<string>,
  inputExceededLimit: boolean,
  durationMs: number,
): DetectionEngineResult {
  return {
    entities: [],
    rejectedCandidates: [],
    duplicateGroups: [],
    summaryByCategory: {},
    totalOccurrences: 0,
    uniqueEntities: 0,
    durationMs,
    scannedLength: 0,
    inputExceededLimit,
    warnings,
    presetUsed: options.preset,
    enabledAdvancedCategories: enabledAdvanced,
  };
}

/**
 * Pure, deterministic client-side PII detection pipeline.
 * Preserves exact original UTF-16 character offsets without mutating or persisting input text.
 */
export function detectPii(
  sourceText: string,
  options: DetectionOptions = { preset: 'essential_pii' },
): DetectionEngineResult {
  const startedAt = nowMs();
  const maxLimit = options.maxInputLength ?? DEFAULT_MAX_SCAN_LENGTH;
  const enabledAdvanced =
    options.preset === 'advanced_india' ? (options.enabledAdvancedCategories ?? []) : [];

  if (typeof sourceText !== 'string' || sourceText.length === 0) {
    return createEmptyResult(options, enabledAdvanced, [], false, 0);
  }

  if (sourceText.length > maxLimit) {
    return createEmptyResult(
      options,
      enabledAdvanced,
      [
        `Input length (${sourceText.length.toLocaleString()} characters) exceeds the safe inline limit of ${maxLimit.toLocaleString()} characters. Split the document into smaller segments instead of truncating sensitive text silently.`,
      ],
      true,
      Math.max(0, nowMs() - startedAt),
    );
  }

  const rawAccepted: RawCandidateMatch[] = [];
  const rawRejected: RejectedCandidate[] = [];
  const warnings: string[] = [];

  for (const runDetector of MANDATORY_DETECTORS) {
    const out = runDetector(sourceText);
    rawAccepted.push(...out.accepted);
    for (const rej of out.rejected) {
      rawRejected.push({
        ...rej,
        id: `rej-${String(rawRejected.length + 1).padStart(3, '0')}`,
      });
    }
  }

  if (options.preset === 'advanced_india') {
    for (const advType of enabledAdvanced) {
      const runAdv = ADVANCED_DETECTOR_MAP[advType];
      if (!runAdv) {
        continue;
      }
      const out = runAdv(sourceText);
      rawAccepted.push(...out.accepted);
      for (const rej of out.rejected) {
        rawRejected.push({
          ...rej,
          id: `rej-${String(rawRejected.length + 1).padStart(3, '0')}`,
        });
      }
    }
  }

  const resolved = resolveOverlappingCandidates(rawAccepted);
  const grouped = groupDetectedEntities(sourceText, resolved);

  if (sourceText.length > 80_000) {
    warnings.push(
      'Large input processed locally in browser memory. Consider scanning documents in smaller sections for rapid highlighting.',
    );
  }

  return {
    entities: grouped.entities,
    rejectedCandidates: rawRejected,
    duplicateGroups: grouped.duplicateGroups,
    summaryByCategory: grouped.summaryByCategory,
    totalOccurrences: grouped.totalOccurrences,
    uniqueEntities: grouped.uniqueEntities,
    durationMs: Math.round((nowMs() - startedAt) * 100) / 100,
    scannedLength: sourceText.length,
    inputExceededLimit: false,
    warnings,
    presetUsed: options.preset,
    enabledAdvancedCategories: enabledAdvanced,
  };
}

/**
 * Cooperative asynchronous detection wrapper allowing UI progress updates and
 * AbortSignal cancellation between detector phases for larger inputs.
 */
export async function detectPiiAsync(
  sourceText: string,
  options: DetectionOptions = { preset: 'essential_pii' },
  signal?: AbortSignal,
): Promise<DetectionEngineResult> {
  const startedAt = nowMs();
  const maxLimit = options.maxInputLength ?? DEFAULT_MAX_SCAN_LENGTH;
  const enabledAdvanced =
    options.preset === 'advanced_india' ? (options.enabledAdvancedCategories ?? []) : [];

  if (signal?.aborted) {
    throw new DOMException('Detection scan was cancelled.', 'AbortError');
  }

  if (typeof sourceText !== 'string' || sourceText.length === 0) {
    return createEmptyResult(options, enabledAdvanced, [], false, 0);
  }

  if (sourceText.length > maxLimit) {
    return createEmptyResult(
      options,
      enabledAdvanced,
      [
        `Input length (${sourceText.length.toLocaleString()} characters) exceeds the safe inline limit of ${maxLimit.toLocaleString()} characters. Split the document into smaller segments instead of truncating sensitive text silently.`,
      ],
      true,
      Math.max(0, nowMs() - startedAt),
    );
  }

  const detectors: DetectorFn[] = [...MANDATORY_DETECTORS];
  if (options.preset === 'advanced_india') {
    for (const advType of enabledAdvanced) {
      const fn = ADVANCED_DETECTOR_MAP[advType];
      if (fn) {
        detectors.push(fn);
      }
    }
  }

  const rawAccepted: RawCandidateMatch[] = [];
  const rawRejected: RejectedCandidate[] = [];
  const shouldYield = sourceText.length > 30_000;

  for (const runDetector of detectors) {
    if (signal?.aborted) {
      throw new DOMException('Detection scan was cancelled.', 'AbortError');
    }

    const out = runDetector(sourceText);
    rawAccepted.push(...out.accepted);
    for (const rej of out.rejected) {
      rawRejected.push({
        ...rej,
        id: `rej-${String(rawRejected.length + 1).padStart(3, '0')}`,
      });
    }

    if (shouldYield) {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 0);
      });
    }
  }

  if (signal?.aborted) {
    throw new DOMException('Detection scan was cancelled.', 'AbortError');
  }

  const resolved = resolveOverlappingCandidates(rawAccepted);
  const grouped = groupDetectedEntities(sourceText, resolved);

  return {
    entities: grouped.entities,
    rejectedCandidates: rawRejected,
    duplicateGroups: grouped.duplicateGroups,
    summaryByCategory: grouped.summaryByCategory,
    totalOccurrences: grouped.totalOccurrences,
    uniqueEntities: grouped.uniqueEntities,
    durationMs: Math.round((nowMs() - startedAt) * 100) / 100,
    scannedLength: sourceText.length,
    inputExceededLimit: false,
    warnings:
      sourceText.length > 80_000
        ? ['Large input processed locally in browser memory.']
        : [],
    presetUsed: options.preset,
    enabledAdvancedCategories: enabledAdvanced,
  };
}
