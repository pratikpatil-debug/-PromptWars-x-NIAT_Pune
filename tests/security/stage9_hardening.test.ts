import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { detectPii } from '../../src/features/detection/engine/detectPii.ts';
import { ALL_ADVANCED_TYPES } from '../../src/features/detection/engine/detectorRegistry.ts';
import { sanitizeText } from '../../src/features/sanitization/engine/sanitizationEngine.ts';
import { initializeEntitySelections } from '../../src/features/sanitization/selection/entitySelectionManager.ts';
import { cloneDefaultPartialPolicies } from '../../src/features/sanitization/policies/maskingPolicyRegistry.ts';
import { validateAndDecodeDocument } from '../../src/features/documents/validation/fileValidator.ts';
import { parseCsvDocument } from '../../src/features/documents/csv/csvParser.ts';
import {
  sanitizeCsvDocument,
  scanCsvDocumentAsync,
} from '../../src/features/documents/csv/csvSanitizer.ts';
import {
  applyCsvFormulaPolicy,
  inspectFormulaCellRisk,
} from '../../src/features/documents/export/formulaInjectionGuard.ts';
import {
  buildCsvExportBundle,
  triggerBrowserFileDownload,
} from '../../src/features/documents/export/documentExporter.ts';
import {
  buildTextComparison,
  computeGranularDiffPair,
  splitGraphemes,
} from '../../src/features/comparison/engine/textDiffEngine.ts';
import { buildCsvComparison } from '../../src/features/comparison/engine/csvDiffEngine.ts';
import {
  clearAllPersistedAuditMetadata,
  containsForbiddenAuditFields,
  loadPersistedAuditSnapshot,
  saveAuditMetadataSnapshot,
} from '../../src/features/audit/storage/auditRetentionStore.ts';
import { generateConsolidatedAuditReport } from '../../src/features/audit/export/auditReportGenerator.ts';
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

describe('Stage 9 — Suite 1: XSS & Script Payload Handling as Inert Data', () => {
  it('treats script/SVG/img payloads as literal text in raw sanitization and diff viewer data structures', () => {
    const xss = '<script>alert("xss")</script> <img src=x onerror=alert(1)> <svg onload="evil()">';
    const raw = `Payload: ${xss}\nContact: alice.xss@example.test\nPhone: +91 98765 43210`;
    const scan = detectPii(raw, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(scan.entities);

    const sanitized = sanitizeText({
      sourceText: raw,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      excludedEntityIds: buckets.excludedEntityIds,
      mode: 'pseudonymize',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });

    assert.equal(sanitized.sanitizedText.includes(xss), true);
    assert.equal(sanitized.sanitizedText.includes('alice.xss@example.test'), false);
    assert.equal(sanitized.sanitizedText.includes('EMAIL_01'), true);
    assert.equal(sanitized.sanitizedText.includes('PHONE_01'), true);

    const diff = buildTextComparison({
      sourceKind: 'raw_text',
      originalText: raw,
      sanitizationResult: sanitized,
      detectedEntities: scan.entities,
      selectionBuckets: buckets,
    });
    const reconstructedSan = diff.segments.map((s) => s.sanitizedText).join('');
    assert.equal(reconstructedSan, sanitized.sanitizedText);
    assert.equal(diff.segments[0]?.lineNumber, 1);
  });

  it('keeps HTML payloads intact as inert CSV cell data while sanitizing co-located PII', async () => {
    const csv =
      'Notes,Email\n"<img src=x onerror=alert(1)>",bob.csv@example.test\n"<b>safe</b>",clean@nulvyra.local';
    const parsed = parseCsvDocument(csv);
    const scan = await scanCsvDocumentAsync(parsed, { preset: 'essential_pii' });
    const san = sanitizeCsvDocument({
      csvData: parsed,
      matches: scan.matches,
      totalInspectedCells: scan.totalInspectedCells,
      mode: 'full_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });
    const cmp = buildCsvComparison({
      originalCsv: parsed,
      matches: scan.matches,
      sanitizedResult: san,
    });

    assert.equal(san.sanitizedRows[0]?.[0], '<img src=x onerror=alert(1)>');
    assert.equal(san.sanitizedRows[0]?.[1], '[REDACTED]');
    assert.ok(cmp.cells.length >= 2);

    const exported = buildCsvExportBundle({
      originalFileName: 'xss.csv',
      csvData: parsed,
      sanitizedResult: san,
      encoding: 'utf-8',
      formulaPolicy: 'safe_prefix_neutralize',
    });
    assert.equal(exported.serializedContent.includes('<img src=x onerror=alert(1)>'), true);
    assert.equal(exported.serializedContent.includes('bob.csv@example.test'), false);
  });
});

describe('Stage 9 — Suite 2: CSV Formula Injection, Malformed Files & Unicode Grapheme Hardening', () => {
  it('flags arithmetic (+1-2, +2*3), Unicode space/zero-width padded (=), and control-prefixed formulas without false positives on safe numeric/masked phone cells', () => {
    const dangerousCells = [
      '=SUM(A1:A5)',
      '@CMD|calc',
      '+1-2',
      '+10-20',
      '+1+2',
      '+2*3',
      '+cmd|calc',
      '+SUM(1,2)',
      '-1+2',
      '-SUM(A1)',
      '\u00A0=1+1',
      '\u200B=SUM(A1)',
      '\uFEFF+cmd|calc',
      ' \t=1+1',
      '\t-42',
      '\r+91 9876543210',
    ];
    for (const cell of dangerousCells) {
      const check = inspectFormulaCellRisk(cell);
      assert.equal(check.suspicious, true, `Expected suspicious=true for ${JSON.stringify(cell)}`);
    }

    const safeCells = [
      '-42',
      '-12.75',
      '+XX XXXXX X3210',
      '+91 ****1234',
      '+91 9876543210',
      'Normal text note',
      '',
    ];
    for (const cell of safeCells) {
      const check = inspectFormulaCellRisk(cell);
      assert.equal(check.suspicious, false, `Expected suspicious=false for ${JSON.stringify(cell)}`);
    }

    const parsed = parseCsvDocument('Col\n+1-2\n\u00A0=1+1\n+XX XXXXX X3210\n-42');
    const applied = applyCsvFormulaPolicy({
      headerCells: parsed.headerCells,
      rows: parsed.rows,
      hasHeaderRow: true,
      columns: parsed.columns,
      policy: 'safe_prefix_neutralize',
    });
    assert.equal(applied.exportRows[0]?.[0], "'+1-2");
    assert.equal(applied.exportRows[1]?.[0], "'\u00A0=1+1");
    assert.equal(applied.exportRows[2]?.[0], '+XX XXXXX X3210');
    assert.equal(applied.exportRows[3]?.[0], '-42');
  });

  it('blocks null bytes and disguised binary payloads uploaded with .txt or .csv extensions', () => {
    const nullBytes = new TextEncoder().encode('hello\0world');
    const nullRes = validateAndDecodeDocument({
      fileName: 'nullbyte.txt',
      fileSizeBytes: nullBytes.byteLength,
      mimeType: 'text/plain',
      bytes: nullBytes,
    });
    assert.notEqual(nullRes.metadata.validationStatus, 'VALID');
    assert.equal(nullRes.decodedText, null);

    const pdfMagic = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const pdfRes = validateAndDecodeDocument({
      fileName: 'fake.csv',
      fileSizeBytes: pdfMagic.byteLength,
      mimeType: 'text/csv',
      bytes: pdfMagic,
    });
    assert.equal(pdfRes.metadata.validationStatus, 'INVALID');
    assert.equal(pdfRes.decodedText, null);

    const zipMagic = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const zipRes = validateAndDecodeDocument({
      fileName: 'fake.txt',
      fileSizeBytes: zipMagic.byteLength,
      mimeType: 'text/plain',
      bytes: zipMagic,
    });
    assert.equal(zipRes.metadata.validationStatus, 'INVALID');
    assert.equal(zipRes.decodedText, null);
  });

  it('preserves full grapheme clusters (combining accents, Devanagari matras, ZWJ emoji) without mid-cluster slicing', () => {
    const sample = 'Café\u0301 👨‍👩‍👧‍👦 आधार demo@example.test';
    const cafeDecomposed = 'Cafe\u0301';
    const clusters = splitGraphemes(`${cafeDecomposed} 👨‍👩‍👧‍👦`);
    assert.equal(clusters.includes('e\u0301'), true);
    assert.equal(clusters.includes('👨‍👩‍👧‍👦'), true);

    const granular = computeGranularDiffPair('op-g', `${cafeDecomposed} 👨‍👩‍👧‍👦`, `${cafeDecomposed} 🛡️`);
    const reconstructedOrig = granular.charOriginal.map((s) => s.text).join('');
    assert.equal(reconstructedOrig, `${cafeDecomposed} 👨‍👩‍👧‍👦`);

    const scan = detectPii(sample, { preset: 'essential_pii' });
    assert.equal(scan.entities.length, 1);
    assert.equal(scan.entities[0]?.matchedValue, 'demo@example.test');
  });
});

describe('Stage 9 — Suite 3: ReDoS Protection & O(N log N) Diff Scalability', () => {
  it('completes adversarial backtracking-prone inputs quickly under tight timing bounds', () => {
    const adversarialInputs = [
      'a'.repeat(10_000) + '@invalid',
      '1:'.repeat(4_000) + '1',
      '4'.repeat(10_000),
      '91 '.repeat(3_000),
      'Address: ' + 'flat '.repeat(3_000),
      'born on 14 Jan' + 'x'.repeat(5_000) + ' 1996',
    ];

    for (const payload of adversarialInputs) {
      const t0 = performance.now();
      detectPii(payload, {
        preset: 'advanced_india',
        enabledAdvancedCategories: [...ALL_ADVANCED_TYPES],
      });
      const elapsed = performance.now() - t0;
      assert.ok(elapsed < 150, `Adversarial probe took too long: ${elapsed.toFixed(2)} ms`);
    }
  });

  it('scales ~100k multi-line diff comparison in O(N log N) well under interactive latency budget', () => {
    const line =
      'Row entry: user.demo@example.test | phone +91 98765 43210 | ip 192.168.1.40 | PAN ABCDE1234F | card 4532015112830366\n';
    const bigText = line.repeat(850); // ~98k chars, 850 lines, 4,250 entities
    const scan = detectPii(bigText, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(scan.entities);
    const san = sanitizeText({
      sourceText: bigText,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      excludedEntityIds: buckets.excludedEntityIds,
      mode: 'partial_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });

    const t0 = performance.now();
    const diff = buildTextComparison({
      sourceKind: 'raw_text',
      originalText: bigText,
      sanitizationResult: san,
      detectedEntities: scan.entities,
      selectionBuckets: buckets,
    });
    const diffMs = performance.now() - t0;

    assert.equal(diff.lineRows.length, 851);
    assert.ok(diffMs < 500, `Expected 100k diff < 500 ms, observed ${diffMs.toFixed(2)} ms`);
  });
});

describe('Stage 9 — Suite 4: Privacy Boundary, Blob Cleanup & Audit Leakage Prevention', () => {
  it('blocks raw PII and pseudonym maps from audit storage and generated JSON/TXT/CSV audit reports', () => {
    const secretEmail = 'confidential.user@nulvyra.local';
    const ops: UnifiedAuditOperation[] = [
      {
        operationId: 'OP-20261127-S9',
        timestampIso: '2026-11-27T10:00:00.000Z',
        localDateKey: '2026-11-27',
        localTimeLabel: '15:30:00',
        sourceType: 'raw_text',
        documentFormat: 'TEXT',
        status: 'COMPLETED',
        durationMs: 3.1,
        uniqueEntitiesDetected: 1,
        totalOccurrencesDetected: 1,
        totalOccurrencesSanitized: 1,
        excludedOccurrences: 0,
        requiresReviewOccurrences: 0,
        rejectedFalsePositives: 0,
        manualRedactionsCount: 0,
        categoryBreakdown: [
          {
            category: 'email',
            label: 'Email',
            detectedOccurrences: 1,
            uniqueEntities: 1,
            sanitizedOccurrences: 1,
          },
        ],
        integrityStatus: 'VERIFIED',
        exportInitiated: false,
        configLog: {
          detectionPreset: 'essential_pii',
          enabledCategories: ['email'],
          sanitizationMode: 'pseudonymize',
          formulaPolicy: null,
        },
        notes: [],
      },
    ];
    const evts: UnifiedAuditEvent[] = [];

    assert.equal(containsForbiddenAuditFields({ originalText: secretEmail }), true);
    assert.equal(containsForbiddenAuditFields({ pseudonymMap: { EMAIL_01: secretEmail } }), true);
    assert.equal(containsForbiddenAuditFields(ops), false);

    const store = createMemoryStorage();
    // Opt-in disabled -> zero writes allowed
    saveAuditMetadataSnapshot(ops, evts, false, store);
    assert.equal(store.length, 0);
    assert.equal(loadPersistedAuditSnapshot(store).value, null);

    // Explicitly rejected if polluted object contains forbidden keys
    const blocked = saveAuditMetadataSnapshot(
      [{ ...ops[0]!, rawValue: secretEmail } as unknown as UnifiedAuditOperation],
      evts,
      true,
      store,
    );
    assert.equal(blocked.ok, false);
    assert.equal(loadPersistedAuditSnapshot(store).value, null);

    // Valid opt-in save followed by clear wipes store completely
    assert.equal(saveAuditMetadataSnapshot(ops, evts, true, store).ok, true);
    clearAllPersistedAuditMetadata(store);
    assert.equal(store.length, 0);

    for (const fmt of ['json', 'txt', 'csv'] as const) {
      const rpt = generateConsolidatedAuditReport({
        operations: ops,
        filters: { sourceFilter: 'all', startDate: '', endDate: '' },
        format: fmt,
      });
      assert.equal('error' in rpt, false);
      if (!('error' in rpt)) {
        assert.equal(rpt.serializedContent.includes(secretEmail), false);
        assert.equal(rpt.serializedContent.includes('EMAIL_01'), false);
      }
    }
  });

  it('revokes temporary Blob object URLs after export download cleanup executes', async () => {
    const parsed = parseCsvDocument('Email\ndemo@example.test');
    const scan = await scanCsvDocumentAsync(parsed, { preset: 'essential_pii' });
    const sanitizedResult = sanitizeCsvDocument({
      csvData: parsed,
      matches: scan.matches,
      totalInspectedCells: scan.totalInspectedCells,
      mode: 'full_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });
    const bundle = buildCsvExportBundle({
      originalFileName: 'export.csv',
      csvData: parsed,
      sanitizedResult,
      encoding: 'utf-8',
      formulaPolicy: 'safe_prefix_neutralize',
    });

    const created: string[] = [];
    const revoked: string[] = [];
    const res = triggerBrowserFileDownload(bundle, {
      createObjectURL: () => {
        const u = 'blob:nulvyra-test/1';
        created.push(u);
        return u;
      },
      revokeObjectURL: (u) => revoked.push(u),
      triggerAnchorDownload: () => {},
      scheduleCleanup: (fn) => fn(),
    });

    assert.equal(res.initiated, true);
    assert.deepEqual(created, ['blob:nulvyra-test/1']);
    assert.deepEqual(revoked, ['blob:nulvyra-test/1']);
  });
});
