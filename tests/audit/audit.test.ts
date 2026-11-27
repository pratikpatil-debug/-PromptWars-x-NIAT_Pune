import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  clearAllPersistedAuditMetadata,
  containsForbiddenAuditFields,
  getRelativeDateGroupLabel,
  loadAuditOptInPreference,
  loadPersistedAuditSnapshot,
  saveAuditMetadataSnapshot,
} from '../../src/features/audit/storage/auditRetentionStore.ts';
import {
  computeAuditAggregates,
  filterAuditOperations,
  generateConsolidatedAuditReport,
  validateAuditFilterDates,
} from '../../src/features/audit/export/auditReportGenerator.ts';
import type {
  UnifiedAuditEvent,
  UnifiedAuditOperation,
} from '../../src/features/audit/types/audit.ts';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function makeSampleOps(): UnifiedAuditOperation[] {
  return [
    {
      operationId: 'OP-20261127-001',
      timestampIso: '2026-11-27T08:15:00.000Z',
      localDateKey: '2026-11-27',
      localTimeLabel: '13:45:00',
      sourceType: 'raw_text',
      documentFormat: 'TEXT',
      status: 'COMPLETED',
      durationMs: 4.2,
      uniqueEntitiesDetected: 2,
      totalOccurrencesDetected: 3,
      totalOccurrencesSanitized: 2,
      excludedOccurrences: 1,
      requiresReviewOccurrences: 0,
      rejectedFalsePositives: 1,
      manualRedactionsCount: 0,
      categoryBreakdown: [
        {
          category: 'email',
          label: 'Email',
          detectedOccurrences: 2,
          uniqueEntities: 1,
          sanitizedOccurrences: 2,
        },
      ],
      integrityStatus: 'VERIFIED',
      exportInitiated: false,
      configLog: {
        detectionPreset: 'essential_pii',
        enabledAdvancedCategoriesCount: 0,
        enabledCategories: [],
        sanitizationMode: 'full_mask',
        sanitizationPresetUsed: 'maximum_privacy',
      },
      notes: [],
    },
    {
      operationId: 'OP-20261127-002',
      timestampIso: '2026-11-27T08:20:00.000Z',
      localDateKey: '2026-11-27',
      localTimeLabel: '13:50:00',
      sourceType: 'csv',
      documentFormat: 'CSV',
      status: 'COMPLETED',
      durationMs: 12.6,
      uniqueEntitiesDetected: 3,
      totalOccurrencesDetected: 5,
      totalOccurrencesSanitized: 5,
      excludedOccurrences: 0,
      requiresReviewOccurrences: 0,
      rejectedFalsePositives: 0,
      manualRedactionsCount: 0,
      categoryBreakdown: [
        {
          category: 'email',
          label: 'Email',
          detectedOccurrences: 3,
          uniqueEntities: 1,
          sanitizedOccurrences: 3,
        },
      ],
      integrityStatus: 'VERIFIED',
      exportInitiated: true,
      exportFormat: 'CSV',
      documentMetrics: {
        rowCount: 3,
        columnCount: 4,
        inspectedCellCount: 9,
        sanitizedCellCount: 5,
        skippedRowCount: 0,
      },
      configLog: {
        detectionPreset: 'advanced_india',
        enabledAdvancedCategoriesCount: 2,
        enabledCategories: ['upi_id', 'ifsc'],
        sanitizationMode: 'pseudonymize',
        delimiterUsed: ',',
        encodingUsed: 'utf-8',
        hasHeaderRow: true,
        scanHeadersEnabled: false,
        selectedColumnIndices: [0, 1, 2],
        formulaPolicy: 'safe_prefix_neutralize',
      },
      notes: [],
    },
    {
      operationId: 'OP-20261126-003',
      timestampIso: '2026-11-26T10:00:00.000Z',
      localDateKey: '2026-11-26',
      localTimeLabel: '15:30:00',
      sourceType: 'txt',
      documentFormat: 'TXT',
      status: 'FAILED',
      durationMs: 0,
      uniqueEntitiesDetected: 0,
      totalOccurrencesDetected: 0,
      totalOccurrencesSanitized: 0,
      excludedOccurrences: 0,
      requiresReviewOccurrences: 0,
      rejectedFalsePositives: 0,
      manualRedactionsCount: 0,
      categoryBreakdown: [],
      integrityStatus: 'FAILED',
      exportInitiated: false,
      configLog: {
        detectionPreset: 'essential_pii',
        enabledAdvancedCategoriesCount: 0,
        enabledCategories: [],
        sanitizationMode: 'partial_mask',
      },
      notes: ['Decoding error test notice'],
    },
  ];
}

describe('Stage 8 — Unified Audit Aggregation, Retention & Privacy Safety', () => {
  it('computes accurate consolidated counts keeping unique vs total occurrences vs documents separate', () => {
    const ops = makeSampleOps();
    const agg = computeAuditAggregates(ops);

    assert.equal(agg.totalOperations, 3);
    assert.equal(agg.rawTextOperations, 1);
    assert.equal(agg.txtOperations, 1);
    assert.equal(agg.csvOperations, 1);
    assert.equal(agg.successfulOperations, 2);
    assert.equal(agg.failedOperations, 1);
    assert.equal(agg.totalDetectedOccurrences, 8);
    assert.equal(agg.summedUniqueEntitiesPerOperation, 5);
    assert.equal(agg.totalSanitizedOccurrences, 7);
    assert.equal(agg.excludedOccurrences, 1);
    assert.equal(agg.exportedDocumentsCount, 1);
  });

  it('rejects forbidden sensitive payload fields and defaults retention to memory-only unless opted in', () => {
    assert.equal(containsForbiddenAuditFields({ sourceText: 'secret demo@example.test' }), true);
    assert.equal(containsForbiddenAuditFields({ customTerms: ['secret'] }), true);
    assert.equal(containsForbiddenAuditFields({ fileName: 'john_doe_pan.csv' }), true);
    assert.equal(containsForbiddenAuditFields(makeSampleOps()), false);

    const store = createMemoryStorage();
    const ops = makeSampleOps();
    const evts: UnifiedAuditEvent[] = [];

    // Default optIn = false does not write metadata to localStorage
    const noOptIn = saveAuditMetadataSnapshot(ops, evts, false, store);
    assert.equal(noOptIn.ok, true);
    assert.equal(loadAuditOptInPreference(store), false);
    assert.equal(loadPersistedAuditSnapshot(store).value, null);

    // Explicit optIn = true stores verified metadata snapshot and reloads safely
    const withOptIn = saveAuditMetadataSnapshot(ops, evts, true, store);
    assert.equal(withOptIn.ok, true);
    assert.equal(loadAuditOptInPreference(store), true);
    const loaded = loadPersistedAuditSnapshot(store);
    assert.equal(loaded.value?.operations.length, 3);

    clearAllPersistedAuditMetadata(store);
    assert.equal(loadAuditOptInPreference(store), false);
    assert.equal(loadPersistedAuditSnapshot(store).value, null);
  });

  it('groups local calendar dates cleanly into Today, Yesterday, and Previous Dates', () => {
    const refNow = new Date(2026, 10, 27, 12, 0, 0); // 2026-11-27 local
    assert.equal(getRelativeDateGroupLabel('2026-11-27', refNow), 'Today');
    assert.equal(getRelativeDateGroupLabel('2026-11-26', refNow), 'Yesterday');
    assert.equal(getRelativeDateGroupLabel('2026-11-20', refNow), 'Previous Dates');
  });
});

describe('Stage 8 — Consolidated JSON, TXT & CSV Audit Report Generation', () => {
  it('validates date ranges and generates privacy-safe JSON, TXT, and CSV reports cleanly', () => {
    const ops = makeSampleOps();
    assert.equal(validateAuditFilterDates('2026-11-28', '2026-11-26').valid, false);

    const filteredCsv = filterAuditOperations(ops, {
      sourceFilter: 'csv',
      startDate: '',
      endDate: '',
    });
    assert.equal(filteredCsv.length, 1);

    const now = new Date(2026, 10, 27, 14, 0, 0);

    // 1. JSON Report
    const jsonRpt = generateConsolidatedAuditReport({
      operations: ops,
      filters: { sourceFilter: 'all', startDate: '2026-11-26', endDate: '2026-11-27' },
      format: 'json',
      now,
    });
    assert.equal('error' in jsonRpt, false);
    if (!('error' in jsonRpt)) {
      assert.equal(jsonRpt.fileName, 'nulvyra_audit_report_2026-11-27.json');
      const parsed = JSON.parse(jsonRpt.serializedContent);
      assert.equal(parsed.brand, 'NULVYRA');
      assert.equal(parsed.aggregates.totalOperations, 3);
      assert.equal(jsonRpt.serializedContent.includes('demo@example.test'), false);
    }

    // 2. TXT Report
    const txtRpt = generateConsolidatedAuditReport({
      operations: ops,
      filters: { sourceFilter: 'all', startDate: '', endDate: '', operationId: 'OP-20261127-001' },
      format: 'txt',
      now,
    });
    assert.equal('error' in txtRpt, false);
    if (!('error' in txtRpt)) {
      assert.equal(txtRpt.fileName, 'nulvyra_processing_summary_2026-11-27.txt');
      assert.equal(txtRpt.operationCount, 1);
      assert.ok(txtRpt.serializedContent.includes('NULVYRA'));
      assert.ok(txtRpt.serializedContent.includes('TOTAL vs. UNIQUE KEPT DISTINCT'));
    }

    // 3. CSV Report
    const csvRpt = generateConsolidatedAuditReport({
      operations: ops,
      filters: { sourceFilter: 'all', startDate: '', endDate: '' },
      format: 'csv',
      now,
    });
    assert.equal('error' in csvRpt, false);
    if (!('error' in csvRpt)) {
      assert.equal(csvRpt.fileName, 'nulvyra_operations_2026-11-27.csv');
      assert.ok(csvRpt.serializedContent.includes('OP-20261127-001'));
      assert.ok(csvRpt.serializedContent.includes('OP-20261127-002'));
    }

    // 4. Rejects empty matched range cleanly
    const emptyRpt = generateConsolidatedAuditReport({
      operations: ops,
      filters: { sourceFilter: 'all', startDate: '2026-12-01', endDate: '2026-12-05' },
      format: 'json',
      now,
    });
    assert.equal('error' in emptyRpt, true);
  });
});
