import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { detectPii } from '../../src/features/detection/engine/detectPii.ts';
import {
  ALL_ADVANCED_TYPES,
  SYNTHETIC_MULTI_PII_SAMPLE,
} from '../../src/features/detection/engine/detectorRegistry.ts';
import type { DetectedEntity } from '../../src/features/detection/types/detection.ts';
import {
  DEFAULT_FULL_MASK_TOKEN,
  validateFullMaskToken,
} from '../../src/features/sanitization/modes/fullMaskEngine.ts';
import { applyPartialMask } from '../../src/features/sanitization/modes/partialMaskEngine.ts';
import {
  cloneDefaultPartialPolicies,
  validatePartialPolicy,
} from '../../src/features/sanitization/policies/maskingPolicyRegistry.ts';
import { createPlaceholderRegistry } from '../../src/features/sanitization/placeholders/placeholderRegistry.ts';
import { resolveEntityPseudonym } from '../../src/features/sanitization/modes/pseudonymizationEngine.ts';
import {
  createManualSelectionFromRange,
  findCustomTermSelections,
} from '../../src/features/sanitization/manual-redaction/manualRedactionManager.ts';
import {
  approveReviewEntities,
  excludeAllEntities,
  getEntitySelectionState,
  initializeEntitySelections,
  selectAllEntities,
  setCategorySelection,
  toggleEntitySelection,
} from '../../src/features/sanitization/selection/entitySelectionManager.ts';
import {
  createEmptyUndoRedoStack,
  pushUndoSnapshot,
  redoSnapshot,
  undoSnapshot,
} from '../../src/features/sanitization/history/undoRedoManager.ts';
import {
  SANITIZATION_PRESETS,
  sanitizeText,
} from '../../src/features/sanitization/engine/sanitizationEngine.ts';
import { verifyTxtDocumentIntegrity } from '../../src/features/documents/integrity/integrityVerifier.ts';
import type { SanitizationConfigSnapshot } from '../../src/features/sanitization/types/redaction.ts';

function makeSyntheticEntity(overrides: Partial<DetectedEntity>): DetectedEntity {
  return {
    id: 'ent-test-1',
    entityType: 'person_name',
    entityLabel: 'Person Name Candidate',
    categoryGroup: 'contextual',
    matchedValue: 'Alice',
    normalizedIdentityKey: 'alice',
    startIndex: 0,
    endIndex: 5,
    confidence: 'low',
    validationStatus: 'HEURISTIC_CANDIDATE',
    validationReason: 'Synthetic test candidate',
    occurrenceIndex: 1,
    occurrenceTotal: 1,
    sourceTier: 'advanced_contextual',
    ...overrides,
  };
}

describe('Suite A — Full Mask Sanitization Engine', () => {
  it('masks single and multiple mandatory entities while keeping source text immutable and preserving punctuation/whitespace', () => {
    const source =
      'Lead:\t<demo@example.test>\nPhone: +91 98765 43210, IP=192.168.10.25.\r\nEnd!';
    const scan = detectPii(source, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(scan.entities);

    const res = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      excludedEntityIds: buckets.excludedEntityIds,
      requiresReviewEntityIds: buckets.requiresReviewEntityIds,
      mode: 'full_mask',
      fullMaskToken: DEFAULT_FULL_MASK_TOKEN,
    });

    assert.equal(res.summary.status, 'SANITIZED');
    assert.equal(
      res.sanitizedText,
      'Lead:\t<[REDACTED]>\nPhone: [REDACTED], IP=[REDACTED].\r\nEnd!',
    );
    assert.equal(res.summary.totalSanitizedOccurrences, 3);
    assert.equal(res.summary.uniqueEntitiesSanitized, 3);
    assert.equal(source.includes('demo@example.test'), true);

    for (const op of res.operations) {
      assert.equal(
        res.sanitizedText.slice(op.outputStartIndex, op.outputEndIndex),
        op.replacementText,
      );
    }
  });

  it('distinguishes selected vs excluded entities and duplicate entity counts accurately', () => {
    const source = 'Primary: demo@example.test; Backup: DEMO@example.test; IP: 10.0.0.1.';
    const scan = detectPii(source, { preset: 'essential_pii' });
    const ipEntity = scan.entities.find((e) => e.entityType === 'ip');
    assert.ok(ipEntity);

    const buckets = toggleEntitySelection(ipEntity, initializeEntitySelections(scan.entities));
    const res = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      excludedEntityIds: buckets.excludedEntityIds,
      requiresReviewEntityIds: buckets.requiresReviewEntityIds,
      mode: 'full_mask',
    });

    assert.equal(res.summary.status, 'SANITIZED');
    assert.equal(res.sanitizedText, 'Primary: [REDACTED]; Backup: [REDACTED]; IP: 10.0.0.1.');
    assert.equal(res.summary.totalSanitizedOccurrences, 2);
    assert.equal(res.summary.uniqueEntitiesSanitized, 1);
    assert.equal(res.summary.excludedEntitiesCount, 1);
  });

  it('masks mandatory and advanced India PII categories cleanly on synthetic sample', () => {
    const scan = detectPii(SYNTHETIC_MULTI_PII_SAMPLE, {
      preset: 'advanced_india',
      enabledAdvancedCategories: ALL_ADVANCED_TYPES,
    });
    const buckets = initializeEntitySelections(scan.entities);

    const res = sanitizeText({
      sourceText: SYNTHETIC_MULTI_PII_SAMPLE,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      excludedEntityIds: buckets.excludedEntityIds,
      requiresReviewEntityIds: buckets.requiresReviewEntityIds,
      mode: 'full_mask',
    });

    assert.equal(res.summary.status, 'SANITIZED');
    assert.equal(res.sanitizedText.includes('demo.user+test@example.test'), false);
    assert.equal(res.sanitizedText.includes('ABCDE1234F'), false);
    assert.equal(res.sanitizedText.includes('192.168.10.25'), false);
    assert.equal(res.summary.requiresReviewCount, buckets.requiresReviewEntityIds.length);
  });

  it('validates custom Full Mask tokens and blocks empty, overly long, or markup-unsafe tokens', () => {
    assert.equal(validateFullMaskToken('').valid, false);
    assert.equal(validateFullMaskToken('   ').valid, false);
    assert.equal(validateFullMaskToken('<script>').valid, false);
    assert.equal(validateFullMaskToken('MASK&BAD').valid, false);
    assert.equal(validateFullMaskToken('BAD\nTOKEN').valid, false);
    assert.equal(validateFullMaskToken('X'.repeat(49)).valid, false);

    const validCustom = validateFullMaskToken('[MASKED_PII]');
    assert.equal(validCustom.valid, true);
    assert.equal(validCustom.token, '[MASKED_PII]');

    const source = 'Email: demo@example.test';
    const scan = detectPii(source, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(scan.entities);

    const failed = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      mode: 'full_mask',
      fullMaskToken: '<unsafe>',
    });
    assert.equal(failed.summary.status, 'FAILED');
    assert.ok(failed.error?.includes('angle brackets'));

    const ok = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      mode: 'full_mask',
      fullMaskToken: '[MASKED_PII]',
    });
    assert.equal(ok.summary.status, 'SANITIZED');
    assert.equal(ok.sanitizedText, 'Email: [MASKED_PII]');
  });
});

describe('Suite B — Partial Mask Policies & Safeguards', () => {
  it('applies documented partial masks for Email (hideDomain false/true), Phone, Aadhaar, Card, PAN, and IPv4/IPv6', () => {
    const policies = cloneDefaultPartialPolicies();

    assert.equal(applyPartialMask('email', 'demo@example.test', policies.email), 'd***@e******.test');
    assert.equal(
      applyPartialMask('email', 'demo@example.test', { ...policies.email, hideDomain: true }),
      'd***@*******.****',
    );
    assert.equal(applyPartialMask('phone', '9876543210', policies.phone), 'XXXXXX3210');
    assert.equal(applyPartialMask('aadhaar', '2345 6789 9012', policies.aadhaar), 'XXXX XXXX 9012');
    assert.equal(
      applyPartialMask('credit_card', '4532-0158-7412-3456', policies.credit_card),
      'XXXX-XXXX-XXXX-3456',
    );
    assert.equal(applyPartialMask('pan', 'ABCDE1234F', policies.pan), 'AB***XXXXF');
    assert.equal(applyPartialMask('ip', '192.168.10.25', policies.ip), '192.XXX.XXX.XXX');
    assert.equal(applyPartialMask('ip', '2001:0db8::1', policies.ip), '2001:XXXX:XXXX:XXXX');
  });

  it('handles additional India categories and defaults uncertain/broad categories safely to Full Mask', () => {
    const policies = cloneDefaultPartialPolicies();

    assert.equal(applyPartialMask('upi_id', 'rahul.pay@okaxis', policies.upi_id), 'r********@okaxis');
    assert.equal(applyPartialMask('ifsc', 'SBIN0001234', policies.ifsc), 'SBXXXXXXXXX');
    assert.equal(
      applyPartialMask('bank_account', '123456789012', policies.bank_account),
      'XXXXXXXX9012',
    );
    assert.equal(applyPartialMask('passport', 'K1234567', policies.passport), 'XXXXXX67');
    assert.equal(
      applyPartialMask('driving_licence', 'MH14 20110012345', policies.driving_licence),
      'XXXX XXXXXXX2345',
    );
    assert.equal(
      applyPartialMask('vehicle_registration', 'MH 12 AB 1234', policies.vehicle_registration),
      'XX XX XX XX34',
    );
    assert.equal(applyPartialMask('pin_code', '411001', policies.pin_code), '[REDACTED]');
    assert.equal(applyPartialMask('date_of_birth', '14/08/1996', policies.date_of_birth), 'XX/XX/1996');
    assert.equal(applyPartialMask('address', '221B MG Road', policies.address), '[REDACTED]');
    assert.equal(applyPartialMask('person_name', 'Aarav Sharma', policies.person_name), '[REDACTED]');
    assert.equal(
      applyPartialMask('person_name', 'Aarav Sharma', {
        ...policies.person_name,
        useFullMaskOverride: false,
      }),
      'A**** S*****',
    );
    assert.equal(applyPartialMask('manual', 'Confidential Token', policies.manual), '[REDACTED]');
  });

  it('rejects overly permissive or invalid partial mask policy overrides via minimum safeguards', () => {
    const policies = cloneDefaultPartialPolicies();

    assert.equal(
      validatePartialPolicy({ ...policies.phone, visiblePrefix: 5 }).valid,
      false,
    );
    assert.equal(
      validatePartialPolicy({ ...policies.phone, visiblePrefix: 2, visibleSuffix: 3 }).valid,
      false,
    );
    assert.equal(
      validatePartialPolicy({ ...policies.pan, visiblePrefix: 3, visibleSuffix: 2 }).valid,
      false,
    );
    assert.equal(
      validatePartialPolicy({ ...policies.pin_code, visibleSuffix: 3 }).valid,
      false,
    );

    const source = 'Call 9876543210';
    const scan = detectPii(source, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(scan.entities);
    const unsafePolicies = {
      ...policies,
      phone: { ...policies.phone, visiblePrefix: 6 },
    };

    const res = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      mode: 'partial_mask',
      partialPolicies: unsafePolicies,
    });

    assert.equal(res.summary.status, 'FAILED');
    assert.ok(res.error?.includes('Minimum masking safeguard'));
  });
});

describe('Suite C — Consistent Pseudonymization Engine', () => {
  it('assigns deterministic category-namespaced placeholders and links normalized duplicates', () => {
    const source =
      'First demo@example.test, repeat DEMO@example.test, second other@example.test, Phone 9876543210 and +91 98765 43210, IP 192.168.10.25.';
    const scan = detectPii(source, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(scan.entities);

    const res = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      excludedEntityIds: buckets.excludedEntityIds,
      mode: 'pseudonymize',
    });

    assert.equal(res.summary.status, 'SANITIZED');
    assert.equal(
      res.sanitizedText,
      'First EMAIL_01, repeat EMAIL_01, second EMAIL_02, Phone PHONE_01 and PHONE_01, IP IP_01.',
    );
    assert.equal(res.summary.totalSanitizedOccurrences, 6);
    assert.equal(res.summary.uniqueEntitiesSanitized, 4);
  });

  it('uses fresh memory-only counters per sanitization run without leaking state across runs', () => {
    const s1 = 'Email first@example.test and second@example.test';
    const scan1 = detectPii(s1, { preset: 'essential_pii' });
    const res1 = sanitizeText({
      sourceText: s1,
      detectedEntities: scan1.entities,
      selectedEntityIds: scan1.entities.map((e) => e.id),
      mode: 'pseudonymize',
    });
    assert.equal(res1.sanitizedText, 'Email EMAIL_01 and EMAIL_02');

    const s2 = 'Email fresh@example.test';
    const scan2 = detectPii(s2, { preset: 'essential_pii' });
    const res2 = sanitizeText({
      sourceText: s2,
      detectedEntities: scan2.entities,
      selectedEntityIds: scan2.entities.map((e) => e.id),
      mode: 'pseudonymize',
    });
    assert.equal(res2.sanitizedText, 'Email EMAIL_01');
  });

  it('keeps uncertain heuristic candidates unmerged unless exact text matches', () => {
    const registry = createPlaceholderRegistry();
    const first = makeSyntheticEntity({
      id: 'h1',
      matchedValue: 'Alice',
      normalizedIdentityKey: 'shared-heuristic',
    });
    const second = makeSyntheticEntity({
      id: 'h2',
      matchedValue: 'Alice Kumar',
      normalizedIdentityKey: 'shared-heuristic',
    });
    const repeat = makeSyntheticEntity({
      id: 'h3',
      matchedValue: 'Alice',
      normalizedIdentityKey: 'different',
    });

    assert.equal(resolveEntityPseudonym(registry, first), 'PERSON_01');
    assert.equal(resolveEntityPseudonym(registry, second), 'PERSON_02');
    assert.equal(resolveEntityPseudonym(registry, repeat), 'PERSON_01');
  });
});

describe('Suite D — Text Handling, Manual Redaction, Custom Terms & Overlap Safety', () => {
  it('preserves emojis and Indian scripts cleanly and validates replacement output indices', () => {
    const source = '🛡️ आधार कार्ड: 2345 6789 9012 | Email: demo@example.test 🚀';
    const scan = detectPii(source, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(scan.entities);

    const res = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      mode: 'partial_mask',
    });

    assert.equal(res.summary.status, 'SANITIZED');
    assert.equal(
      res.sanitizedText,
      '🛡️ आधार कार्ड: XXXX XXXX 9012 | Email: d***@e******.test 🚀',
    );
    for (const op of res.operations) {
      assert.equal(
        res.sanitizedText.slice(op.outputStartIndex, op.outputEndIndex),
        op.replacementText,
      );
    }
  });

  it('rejects empty source text and out-of-bounds or stale entity spans cleanly without mutation', () => {
    const emptyRes = sanitizeText({
      sourceText: '',
      detectedEntities: [],
      selectedEntityIds: [],
      mode: 'full_mask',
    });
    assert.equal(emptyRes.summary.status, 'FAILED');
    assert.ok(emptyRes.error?.includes('empty'));

    const modifiedText = 'Changed text without match';
    const staleEntity = makeSyntheticEntity({
      id: 'stale-1',
      entityType: 'email',
      entityLabel: 'Email Address',
      matchedValue: 'demo@example.test',
      normalizedIdentityKey: 'demo@example.test',
      startIndex: 0,
      endIndex: 17,
      validationStatus: 'FORMAT_VALID',
    });

    const staleRes = sanitizeText({
      sourceText: modifiedText,
      detectedEntities: [staleEntity],
      selectedEntityIds: ['stale-1'],
      mode: 'full_mask',
    });
    assert.equal(staleRes.summary.status, 'FAILED');
    assert.ok(staleRes.error?.includes('Stale span'));
  });

  it('creates valid manual selection spans and safely resolves literal custom terms including regex characters', () => {
    const source = 'Internal code a+b(1) shared by DemoDept; demoDept lead notes.';

    const whitespaceOnly = createManualSelectionFromRange(source, 8, 9, 0);
    assert.equal(whitespaceOnly.selection, null);
    assert.ok(whitespaceOnly.error);

    const badRange = createManualSelectionFromRange(source, -1, 5, 0);
    assert.equal(badRange.selection, null);

    const validRange = createManualSelectionFromRange(source, source.indexOf('lead notes'), source.length - 1, 0);
    assert.ok(validRange.selection);
    assert.equal(validRange.selection.matchedValue, 'lead notes');

    const termMatches = findCustomTermSelections(source, [
      { id: 't1', term: 'a+b(1)', caseSensitive: true, wholeWord: false },
      { id: 't2', term: 'demodept', caseSensitive: false, wholeWord: true },
    ]);
    assert.equal(termMatches.length, 3);

    const combinedManual = [validRange.selection, ...termMatches];
    const res = sanitizeText({
      sourceText: source,
      detectedEntities: [],
      selectedEntityIds: [],
      manualSelections: combinedManual,
      mode: 'pseudonymize',
    });

    assert.equal(res.summary.status, 'SANITIZED');
    assert.equal(
      res.sanitizedText,
      'Internal code MANUAL_01 shared by MANUAL_02; MANUAL_03 MANUAL_04.',
    );
    assert.equal(res.summary.manualRedactionsCount, 4);
  });

  it('resolves overlapping detected and manual spans deterministically without double-replacing', () => {
    const source = 'Reach demo@example.test urgently.';
    const scan = detectPii(source, { preset: 'essential_pii' });
    const emailStart = source.indexOf('demo@example.test');
    const overlappingManual = createManualSelectionFromRange(
      source,
      emailStart - 6,
      emailStart + 4,
      0,
    );
    assert.ok(overlappingManual.selection);

    const res = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: scan.entities.map((e) => e.id),
      manualSelections: [overlappingManual.selection],
      mode: 'full_mask',
    });

    assert.equal(res.summary.status, 'SANITIZED');
    assert.equal(res.sanitizedText, 'Reach [REDACTED] urgently.');
    assert.equal(res.operations.length, 1);
    assert.equal(res.warnings.length, 1);
  });
});

describe('Suite E — Selection Management, Presets & Memory-Only Undo/Redo', () => {
  it('routes uncertain heuristic items to requires_review and supports category/bulk controls', () => {
    const text =
      'Email demo@example.test, Phone 9876543210\nName: Aarav Sharma\nAddress: Flat 402, Ember Enclave, Baner Road, Pune 411045';
    const scan = detectPii(text, {
      preset: 'advanced_india',
      enabledAdvancedCategories: ALL_ADVANCED_TYPES,
    });

    const initial = initializeEntitySelections(scan.entities);
    const heuristicIds = initial.requiresReviewEntityIds;
    assert.ok(heuristicIds.length >= 1);

    const reviewEntity = scan.entities.find((e) => heuristicIds.includes(e.id));
    assert.ok(reviewEntity);
    assert.equal(getEntitySelectionState(reviewEntity, initial), 'requires_review');

    // Without approval, heuristic item is NOT silently sanitized
    const beforeApprove = sanitizeText({
      sourceText: text,
      detectedEntities: scan.entities,
      selectedEntityIds: initial.selectedEntityIds,
      excludedEntityIds: initial.excludedEntityIds,
      requiresReviewEntityIds: initial.requiresReviewEntityIds,
      mode: 'full_mask',
    });
    assert.equal(beforeApprove.sanitizedText.includes(reviewEntity.matchedValue), true);

    const afterApprove = approveReviewEntities(initial);
    assert.equal(afterApprove.requiresReviewEntityIds.length, 0);
    assert.equal(getEntitySelectionState(reviewEntity, afterApprove), 'selected');

    const excludedEmail = setCategorySelection(scan.entities, 'email', false, afterApprove);
    assert.equal(
      excludedEmail.excludedEntityIds.some(
        (id) => scan.entities.find((e) => e.id === id)?.entityType === 'email',
      ),
      true,
    );

    const noneSelected = excludeAllEntities(scan.entities);
    assert.equal(noneSelected.selectedEntityIds.length, 0);
    const allSelected = selectAllEntities(scan.entities);
    assert.equal(allSelected.selectedEntityIds.length, scan.entities.length);
  });

  it('supports undo/redo for same source text and blocks stale restoration when source text changes', () => {
    const policies = cloneDefaultPartialPolicies();
    const snap1: SanitizationConfigSnapshot = {
      sourceTextSnapshot: 'text A',
      presetId: 'maximum_privacy',
      mode: 'full_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: policies,
      selectedEntityIds: ['e1'],
      excludedEntityIds: [],
      requiresReviewEntityIds: [],
      manualSelections: [],
      customTerms: [],
    };
    const snap2: SanitizationConfigSnapshot = {
      ...snap1,
      presetId: 'dataset_preparation',
      mode: 'pseudonymize',
    };

    let stack = createEmptyUndoRedoStack();
    stack = pushUndoSnapshot(stack, snap1);

    const undone = undoSnapshot(stack, snap2);
    assert.equal(undone.restored?.mode, 'full_mask');

    const redone = redoSnapshot(undone.nextStack, snap1);
    assert.equal(redone.restored?.mode, 'pseudonymize');

    // Changing source text must prevent stale undo across mismatched input
    const mismatchedCurrent: SanitizationConfigSnapshot = {
      ...snap2,
      sourceTextSnapshot: 'text B',
    };
    const staleUndo = undoSnapshot(stack, mismatchedCurrent);
    assert.equal(staleUndo.restored, null);

    // Ensure all 3 convenience presets map cleanly to valid modes
    assert.equal(SANITIZATION_PRESETS.length, 3);
  });
});

describe('Suite F — NO_CHANGES Preservation & TXT Integrity Compatibility', () => {
  it('returns NO_CHANGES with unchanged text when zero PII entities are detected', () => {
    const cleanInput = 'Ordinary non-sensitive team meeting summary at 3 PM.';
    const scan = detectPii(cleanInput, { preset: 'essential_pii' });
    assert.equal(scan.entities.length, 0);

    const buckets = initializeEntitySelections(scan.entities);
    const res = sanitizeText({
      sourceText: cleanInput,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      excludedEntityIds: buckets.excludedEntityIds,
      requiresReviewEntityIds: buckets.requiresReviewEntityIds,
      manualSelections: [],
      mode: 'full_mask',
      fullMaskToken: DEFAULT_FULL_MASK_TOKEN,
      partialPolicies: cloneDefaultPartialPolicies(),
    });

    assert.equal(res.summary.status, 'NO_CHANGES');
    assert.equal(res.summary.noChangeReason, 'no_pii_detected');
    assert.equal(res.sanitizedText, cleanInput);
    assert.equal(res.error, undefined);
    assert.equal(res.operations.length, 0);

    const integrity = verifyTxtDocumentIntegrity({
      originalText: cleanInput,
      sanitizationResult: res,
      detectedEntities: scan.entities,
      selectionBuckets: buckets,
    });
    assert.equal(integrity.passed, true);
    assert.equal(integrity.hasPartialIssues, false);
  });

  it('distinguishes all_excluded, requires_review_only, and none_selected cleanly under NO_CHANGES', () => {
    const emailSource = 'Send notes to clean.contact@example.test today.';
    const emailScan = detectPii(emailSource, { preset: 'essential_pii' });
    assert.equal(emailScan.entities.length, 1);

    const excludedBuckets = excludeAllEntities(emailScan.entities);
    const allExcludedRes = sanitizeText({
      sourceText: emailSource,
      detectedEntities: emailScan.entities,
      selectedEntityIds: excludedBuckets.selectedEntityIds,
      excludedEntityIds: excludedBuckets.excludedEntityIds,
      requiresReviewEntityIds: excludedBuckets.requiresReviewEntityIds,
      manualSelections: [],
      mode: 'full_mask',
      fullMaskToken: DEFAULT_FULL_MASK_TOKEN,
      partialPolicies: cloneDefaultPartialPolicies(),
    });
    assert.equal(allExcludedRes.summary.status, 'NO_CHANGES');
    assert.equal(allExcludedRes.summary.noChangeReason, 'all_excluded');
    assert.equal(allExcludedRes.sanitizedText, emailSource);
    assert.equal(allExcludedRes.error, undefined);

    const noneSelectedRes = sanitizeText({
      sourceText: emailSource,
      detectedEntities: emailScan.entities,
      selectedEntityIds: [],
      excludedEntityIds: [],
      requiresReviewEntityIds: [],
      manualSelections: [],
      mode: 'full_mask',
      fullMaskToken: DEFAULT_FULL_MASK_TOKEN,
      partialPolicies: cloneDefaultPartialPolicies(),
    });
    assert.equal(noneSelectedRes.summary.status, 'NO_CHANGES');
    assert.equal(noneSelectedRes.summary.noChangeReason, 'none_selected');
    assert.equal(noneSelectedRes.sanitizedText, emailSource);

    const reviewText = 'Review candidate Alice tomorrow.';
    const reviewEntity = makeSyntheticEntity({
      id: 'rev-1',
      matchedValue: 'Alice',
      startIndex: 17,
      endIndex: 22,
      validationStatus: 'HEURISTIC_CANDIDATE',
    });
    const reviewBuckets = initializeEntitySelections([reviewEntity]);
    const reviewOnlyRes = sanitizeText({
      sourceText: reviewText,
      detectedEntities: [reviewEntity],
      selectedEntityIds: reviewBuckets.selectedEntityIds,
      excludedEntityIds: reviewBuckets.excludedEntityIds,
      requiresReviewEntityIds: reviewBuckets.requiresReviewEntityIds,
      manualSelections: [],
      mode: 'full_mask',
      fullMaskToken: DEFAULT_FULL_MASK_TOKEN,
      partialPolicies: cloneDefaultPartialPolicies(),
    });
    assert.equal(reviewOnlyRes.summary.status, 'NO_CHANGES');
    assert.equal(reviewOnlyRes.summary.noChangeReason, 'requires_review_only');
    assert.equal(reviewOnlyRes.sanitizedText, reviewText);
  });
});
