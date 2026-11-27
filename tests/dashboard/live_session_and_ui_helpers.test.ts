import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  detectPii,
  detectPiiAsync,
} from '../../src/features/detection/engine/detectPii.ts';
import { buildTextComparison } from '../../src/features/comparison/engine/textDiffEngine.ts';
import { sanitizeText } from '../../src/features/sanitization/engine/sanitizationEngine.ts';
import {
  clonePartialPolicies,
  DEFAULT_PARTIAL_POLICIES,
} from '../../src/features/sanitization/policies/maskingPolicyRegistry.ts';
import { initializeEntitySelections } from '../../src/features/sanitization/selection/entitySelectionManager.ts';
import { containsForbiddenAuditFields } from '../../src/features/audit/storage/auditRetentionStore.ts';
import {
  auditSessionReducer,
  createInitialAuditSessionState,
  deriveAuditEventKind,
} from '../../src/features/dashboard/auditSessionReducer.ts';
import {
  buildRawTextConfigLog,
  buildRawTextOperationRecord,
  buildStaleScanErrorResult,
  mergeManualSelections,
  sameCategorySet,
} from '../../src/features/dashboard/sanitizationSessionHelpers.ts';
import {
  buildCsvSanitizedAuditOperation,
  buildDocumentConfigLog,
  buildDocumentLifecycleFailureOperation,
  buildTxtSanitizedAuditOperation,
} from '../../src/features/documents/documentAuditBuilders.ts';
import { parseCsvDocument } from '../../src/features/documents/csv/csvParser.ts';
import { sanitizeCsvDocument, scanCsvDocumentAsync } from '../../src/features/documents/csv/csvSanitizer.ts';
import { verifyCsvDocumentIntegrity, verifyTxtDocumentIntegrity } from '../../src/features/documents/integrity/integrityVerifier.ts';
import { analyzeTxtDocument, sanitizeTxtDocument } from '../../src/features/documents/txt/txtProcessor.ts';
import { resolveMotionPreference } from '../../src/features/motion/motionContextValue.ts';
import {
  getSelectionStatusBadge,
  getSplitPaneStyle,
  getValidationBadgeTone,
  parseUnionOption,
  SANITIZATION_MODE_LABELS,
  SANITIZATION_MODE_SHORT_LABELS,
} from '../../src/lib/sanitizationLabels.ts';
import { nowMs } from '../../src/utils/timing.ts';

describe('Suite G — Shared UI Label, Badge, Split Pane & Union Option Helpers', () => {
  it('provides consistent labels, validation tones, selection badges, and safe union narrowing', () => {
    assert.equal(SANITIZATION_MODE_LABELS.full_mask, 'Full Mask');
    assert.equal(SANITIZATION_MODE_LABELS.partial_mask, 'Partial Mask');
    assert.equal(SANITIZATION_MODE_LABELS.pseudonymize, 'Consistent Pseudonymization');
    assert.equal(SANITIZATION_MODE_SHORT_LABELS.pseudonymize, 'Pseudonymize');

    assert.equal(getValidationBadgeTone('CHECKSUM_VALID'), 'success');
    assert.equal(getValidationBadgeTone('FORMAT_MATCH'), 'accent');
    assert.equal(getValidationBadgeTone('HEURISTIC_CANDIDATE'), 'warning');
    assert.equal(getValidationBadgeTone('CHECKSUM_INVALID'), 'danger');
    assert.equal(getValidationBadgeTone('UNVERIFIED'), 'neutral');

    assert.deepEqual(getSelectionStatusBadge('selected', false), { label: 'Selected', tone: 'accent' });
    assert.deepEqual(getSelectionStatusBadge('selected', true), { label: 'Sanitized', tone: 'success' });
    assert.deepEqual(getSelectionStatusBadge('requires_review', false), {
      label: 'Requires Review',
      tone: 'warning',
    });

    assert.equal(parseUnionOption('csv', ['all', 'raw_text', 'txt', 'csv'] as const, 'all'), 'csv');
    assert.equal(parseUnionOption('__proto__', ['all', 'raw_text', 'txt', 'csv'] as const, 'all'), 'all');

    const splitStyle = getSplitPaneStyle(42) as Record<string, string>;
    assert.equal(splitStyle['--split-left'], '42%');
  });

  it('resolves three-state motion preferences and reads monotonic timing safely', () => {
    assert.equal(resolveMotionPreference('full'), 'full');
    assert.equal(resolveMotionPreference('reduced'), 'reduced');
    assert.equal(resolveMotionPreference('system'), 'system');
    assert.equal(resolveMotionPreference('unexpected_value'), 'system');
    assert.equal(resolveMotionPreference(undefined), 'system');

    const t1 = nowMs();
    const t2 = nowMs();
    assert.equal(Number.isFinite(t1), true);
    assert.equal(t2 >= t1, true);
  });
});

describe('Suite H — Live Session Helpers, Cloning & Stale State Safeguards', () => {
  it('deep-clones partial mask policies without mutating defaults and checks category sets deterministically', () => {
    const cloned = clonePartialPolicies();
    cloned.email.hideDomain = true;
    cloned.phone.maskChar = '*';

    assert.equal(DEFAULT_PARTIAL_POLICIES.email.hideDomain, false);
    assert.equal(DEFAULT_PARTIAL_POLICIES.phone.maskChar, 'X');

    assert.equal(sameCategorySet(['upi_id', 'ifsc'], ['ifsc', 'upi_id']), true);
    assert.equal(sameCategorySet(['upi_id'], ['upi_id', 'ifsc']), false);
  });

  it('merges custom terms cleanly without duplicating overlapping manual cursor spans', () => {
    const text = 'Secret Project Apollo overlaps Secret Project Apollo again.';
    const manualRanges = [
      {
        id: 'manual-1',
        startIndex: 7,
        endIndex: 21,
        matchedValue: 'Project Apollo',
        label: 'Manual Selection',
        source: 'selection' as const,
      },
    ];
    const merged = mergeManualSelections(text, manualRanges, [
      { id: 'term-1', term: 'Project Apollo', caseSensitive: true, wholeWord: false },
    ]);

    assert.equal(merged.length, 2);
    assert.equal(merged[0]?.id, 'manual-1');
    assert.equal(merged[1]?.startIndex, 38);
  });

  it('builds privacy-safe raw-text operation records for SANITIZED, NO_CHANGES, and stale states', () => {
    const configLog = buildRawTextConfigLog({
      detectionPreset: 'advanced_india',
      enabledAdvancedCategories: ['upi_id'],
      selectedMode: 'pseudonymize',
      sanitizationPreset: 'analytics_safe',
    });
    assert.equal(configLog.enabledAdvancedCategoriesCount, 1);
    assert.deepEqual(configLog.enabledCategories, ['upi_id']);

    const source = 'Contact demo@example.test, PAN ABCDE1234F, or pay demo@upi today.';
    const scan = detectPii(source, { preset: 'advanced_india', enabledAdvancedCategories: ['upi_id'] });
    const buckets = initializeEntitySelections(scan.entities);
    const san = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      requiresReviewEntityIds: buckets.requiresReviewEntityIds,
      mode: 'pseudonymize',
    });

    const sanitizedOp = buildRawTextOperationRecord({ detectedScan: scan, result: san, configLog });
    assert.equal(sanitizedOp.status, 'COMPLETED');
    assert.equal(sanitizedOp.totalOccurrencesDetected, 3);
    assert.equal(sanitizedOp.totalOccurrencesSanitized, 2);
    assert.equal(sanitizedOp.requiresReviewOccurrences, 1);
    assert.equal(containsForbiddenAuditFields(sanitizedOp), false);

    const noPii = sanitizeText({
      sourceText: 'Routine status memo with zero identifiers.',
      detectedEntities: [],
      selectedEntityIds: [],
      mode: 'full_mask',
    });
    const noChangesOp = buildRawTextOperationRecord({
      detectedScan: detectPii('Routine status memo with zero identifiers.'),
      result: noPii,
      configLog,
    });
    assert.equal(noChangesOp.status, 'COMPLETED');
    assert.equal(noChangesOp.totalOccurrencesSanitized, 0);

    const stale = buildStaleScanErrorResult({
      selectedMode: 'full_mask',
      excludedCount: 1,
      requiresReviewCount: 2,
    });
    assert.equal(stale.summary.status, 'FAILED');
    assert.equal(stale.summary.excludedEntitiesCount, 1);
    assert.equal(stale.summary.requiresReviewCount, 2);
  });
});

describe('Suite I — Audit Session Reducer & Document Audit Builders', () => {
  it('tracks operations, idempotent diff views, explicit export marking, deletion, and clears cleanly', () => {
    let state = createInitialAuditSessionState();
    const record = {
      operationId: 'OP-20261127-001',
      timestampIso: '2026-11-27T09:00:00.000Z',
      localDateKey: '2026-11-27',
      localTimeLabel: '09:00:00',
      ...buildDocumentLifecycleFailureOperation({
        ext: 'txt',
        status: 'CANCELLED',
        configLog: buildDocumentConfigLog({
          detectionPreset: 'essential_pii',
          enabledAdvancedCategories: [],
          selectedMode: 'full_mask',
          sanitizationPreset: 'maximum_privacy',
          encodingUsed: 'utf-8',
        }),
        notes: ['Cancelled by user'],
      }),
    };
    const evt = {
      eventId: 'EVT-1',
      timestampIso: record.timestampIso,
      localDateKey: record.localDateKey,
      localTimeLabel: record.localTimeLabel,
      kind: deriveAuditEventKind(record),
      title: 'TXT Operation CANCELLED',
      description: 'Cancelled safely',
      sourceType: 'txt' as const,
      status: 'warning' as const,
      operationId: record.operationId,
    };

    state = auditSessionReducer(state, { type: 'RECORD_OPERATION', record, event: evt });
    assert.equal(state.operations.length, 1);
    assert.equal(state.operations[0]?.exportInitiated, false);

    // Viewing comparison sets diffGenerated once and stays idempotent
    state = auditSessionReducer(state, {
      type: 'MARK_COMPARISON_VIEWED',
      operationId: 'OP-20261127-001',
    });
    assert.equal(state.operations[0]?.comparisonSummary?.diffGenerated, true);
    const revAfterDiff = state.revision;
    state = auditSessionReducer(state, {
      type: 'MARK_COMPARISON_VIEWED',
      operationId: 'OP-20261127-001',
    });
    assert.equal(state.revision, revAfterDiff);

    // Export only transitions when MARK_EXPORTED dispatches explicitly
    state = auditSessionReducer(state, {
      type: 'MARK_EXPORTED',
      operationId: 'OP-20261127-001',
      format: 'TXT',
      event: { ...evt, eventId: 'EVT-2', kind: 'export_initiated', status: 'success' },
    });
    assert.equal(state.operations[0]?.exportInitiated, true);
    assert.equal(state.operations[0]?.exportFormat, 'TXT');
    assert.equal(state.events.length, 2);

    state = auditSessionReducer(state, {
      type: 'DELETE_OPERATION',
      operationId: 'OP-20261127-001',
    });
    assert.equal(state.operations.length, 0);

    state = auditSessionReducer(state, { type: 'CLEAR_ALL' });
    assert.equal(state.events.length, 0);
  });

  it('builds privacy-safe TXT and CSV document audit operations from real processed outputs', async () => {
    const rawTxt = 'Email demo@example.test\nPAN ABCDE1234F';
    const txtMeta = analyzeTxtDocument(rawTxt);
    const txtScan = detectPii(rawTxt, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(txtScan.entities);
    const txtSan = sanitizeTxtDocument({
      sourceText: rawTxt,
      detectedEntities: txtScan.entities,
      selectionBuckets: buckets,
      manualSelections: [],
      mode: 'full_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: DEFAULT_PARTIAL_POLICIES,
    });
    const txtReport = verifyTxtDocumentIntegrity({
      originalText: rawTxt,
      sanitizationResult: txtSan.sanitizationResult,
      detectedEntities: txtScan.entities,
      selectionBuckets: buckets,
    });
    const txtOp = buildTxtSanitizedAuditOperation({
      txtData: txtMeta,
      scanResult: txtScan,
      sanitized: txtSan,
      manualSelectionsCount: 0,
      configLog: buildDocumentConfigLog({
        detectionPreset: 'essential_pii',
        enabledAdvancedCategories: [],
        selectedMode: 'full_mask',
        sanitizationPreset: 'maximum_privacy',
        encodingUsed: 'utf-8',
      }),
      report: txtReport,
    });
    assert.equal(txtOp.documentFormat, 'TXT');
    assert.equal(txtOp.exportInitiated, false);
    assert.equal(containsForbiddenAuditFields(txtOp), false);

    const rawCsv = 'Name,Email\nAarav,demo@example.test';
    const csvData = parseCsvDocument(rawCsv);
    const csvScan = await scanCsvDocumentAsync(csvData, { preset: 'essential_pii' });
    const csvSan = sanitizeCsvDocument({
      csvData,
      matches: csvScan.matches,
      totalInspectedCells: csvScan.totalInspectedCells,
      mode: 'partial_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: DEFAULT_PARTIAL_POLICIES,
    });
    const csvReport = verifyCsvDocumentIntegrity({ originalCsv: csvData, sanitizedResult: csvSan });
    const csvOp = buildCsvSanitizedAuditOperation({
      csvData,
      matches: csvScan.matches,
      sanitized: csvSan,
      report: csvReport,
      configLog: buildDocumentConfigLog({
        detectionPreset: 'essential_pii',
        enabledAdvancedCategories: [],
        selectedMode: 'partial_mask',
        sanitizationPreset: null,
        encodingUsed: 'utf-8',
        csvData,
        formulaPolicy: 'safe_prefix_neutralize',
      }),
    });
    assert.equal(csvOp.documentFormat, 'CSV');
    assert.equal(csvOp.exportInitiated, false);
    assert.equal(containsForbiddenAuditFields(csvOp), false);
    assert.equal(csvOp.configLog.formulaPolicy, 'safe_prefix_neutralize');
  });

  it('aborts in-flight async detection cleanly via AbortSignal and produces unchanged diff under NO_CHANGES', async () => {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      () => detectPiiAsync('Contact demo@example.test', { preset: 'essential_pii' }, controller.signal),
      (err: unknown) => err instanceof DOMException && err.name === 'AbortError',
    );

    const safeText = 'Zero sensitive personal identifiers exist here.';
    const scan = detectPii(safeText, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(scan.entities);
    const san = sanitizeText({
      sourceText: safeText,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      mode: 'full_mask',
    });
    assert.equal(san.summary.status, 'NO_CHANGES');

    const diff = buildTextComparison({
      sourceKind: 'raw_text',
      originalText: safeText,
      sanitizationResult: san,
      detectedEntities: scan.entities,
      selectionBuckets: buckets,
    });
    assert.equal(diff.navigableChanges.length, 0);
    assert.equal(diff.summary.totalSanitizedOccurrences, 0);
    assert.equal(diff.summary.unchangedLinesCount, 1);
  });
});
