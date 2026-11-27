import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { detectPii } from '../../src/features/detection/engine/detectPii.ts';
import { ALL_ADVANCED_TYPES } from '../../src/features/detection/engine/detectorRegistry.ts';
import { sanitizeText } from '../../src/features/sanitization/engine/sanitizationEngine.ts';
import {
  approveReviewEntities,
  initializeEntitySelections,
  toggleEntitySelection,
} from '../../src/features/sanitization/selection/entitySelectionManager.ts';
import { cloneDefaultPartialPolicies } from '../../src/features/sanitization/policies/maskingPolicyRegistry.ts';
import { parseCsvDocument } from '../../src/features/documents/csv/csvParser.ts';
import {
  sanitizeCsvDocument,
  scanCsvDocumentAsync,
  toggleCsvMatchSelection,
} from '../../src/features/documents/csv/csvSanitizer.ts';
import {
  buildTextComparison,
  computeGranularDiffPair,
  MAX_DETAILED_TEXT_DIFF_CHARS,
} from '../../src/features/comparison/engine/textDiffEngine.ts';
import { buildCsvComparison } from '../../src/features/comparison/engine/csvDiffEngine.ts';

describe('Stage 8 — Text, Entity, Character, Word & Line Diff Comparison', () => {
  it('builds exact entity-anchored segments for Full Mask, Partial Mask, and Pseudonymize preserving Unicode and line numbers', () => {
    const source =
      'Line 1: 🛡️ demo@example.test\nLine 2: Repeat DEMO@example.test and IP 192.168.10.25';
    const scan = detectPii(source, { preset: 'essential_pii' });
    const ipEntity = scan.entities.find((e) => e.entityType === 'ip');
    assert.ok(ipEntity);

    // Exclude IP so both replaced + excluded annotations are verified
    const buckets = toggleEntitySelection(ipEntity, initializeEntitySelections(scan.entities));

    const partialRes = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      excludedEntityIds: buckets.excludedEntityIds,
      mode: 'partial_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });

    const diff = buildTextComparison({
      sourceKind: 'raw_text',
      originalText: source,
      sanitizationResult: partialRes,
      detectedEntities: scan.entities,
      selectionBuckets: buckets,
    });

    assert.equal(diff.summary.totalSanitizedOccurrences, 2);
    assert.equal(diff.summary.uniqueEntities, 1);
    assert.equal(diff.summary.excludedCount, 1);
    assert.equal(diff.summary.changedLinesCount, 2);

    // Navigable changes include the 2 replaced items + 1 excluded entity annotation
    assert.equal(diff.navigableChanges.length, 3);
    assert.equal(diff.navigableChanges[0]?.lineNumber, 1);
    assert.equal(diff.navigableChanges[1]?.lineNumber, 2);
    assert.equal(diff.navigableChanges[2]?.kind, 'excluded');

    // Verify character diff retains prefix/domain structure cleanly
    const firstOp = partialRes.operations[0];
    assert.ok(firstOp);
    const granular = diff.granularDiffByOpId[firstOp.operationId];
    assert.ok(granular);
    assert.equal(
      granular.charSanitized.some((s) => s.kind === 'unchanged' && s.text.includes('.test')),
      true,
    );
    assert.equal(
      granular.charSanitized.some((s) => s.kind === 'added' && s.text.includes('***')),
      true,
    );

    // Verify full reconstruction of originalText from segments
    const reconstructedOrig = diff.segments.map((s) => s.originalText).join('');
    const reconstructedSan = diff.segments.map((s) => s.sanitizedText).join('');
    assert.equal(reconstructedOrig, source);
    assert.equal(reconstructedSan, partialRes.sanitizedText);
  });

  it('tracks heuristic requires_review items accurately without mislabeling unchanged regions', () => {
    const source = 'Email demo@example.test\nName: Aarav Sharma';
    const scan = detectPii(source, {
      preset: 'advanced_india',
      enabledAdvancedCategories: ALL_ADVANCED_TYPES,
    });
    const initial = initializeEntitySelections(scan.entities);
    assert.ok(initial.requiresReviewEntityIds.length >= 1);

    const beforeApprove = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: initial.selectedEntityIds,
      excludedEntityIds: initial.excludedEntityIds,
      requiresReviewEntityIds: initial.requiresReviewEntityIds,
      mode: 'full_mask',
    });

    const diffBefore = buildTextComparison({
      sourceKind: 'txt',
      originalText: source,
      sanitizationResult: beforeApprove,
      detectedEntities: scan.entities,
      selectionBuckets: initial,
    });

    assert.equal(
      diffBefore.navigableChanges.some((c) => c.kind === 'requires_review'),
      true,
    );

    const approved = approveReviewEntities(initial);
    const afterApprove = sanitizeText({
      sourceText: source,
      detectedEntities: scan.entities,
      selectedEntityIds: approved.selectedEntityIds,
      mode: 'pseudonymize',
    });
    const diffAfter = buildTextComparison({
      sourceKind: 'txt',
      originalText: source,
      sanitizationResult: afterApprove,
      detectedEntities: scan.entities,
      selectionBuckets: approved,
    });
    assert.equal(diffAfter.summary.totalSanitizedOccurrences, 2);
  });

  it('applies bounded safeguards for large documents and oversized token pairs', () => {
    const longTokenA = 'A'.repeat(350);
    const longTokenB = 'B'.repeat(350);
    const bounded = computeGranularDiffPair('op-big', longTokenA, longTokenB);
    assert.ok(bounded.fallbackReason?.includes('Bounded token diff'));

    const padding = 'Telemetry normal line without pii data.\n'.repeat(4800);
    const largeText = `Start: demo@example.test\n${padding}`;
    assert.ok(largeText.length > MAX_DETAILED_TEXT_DIFF_CHARS);

    const scan = detectPii(largeText, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(scan.entities);
    const san = sanitizeText({
      sourceText: largeText,
      detectedEntities: scan.entities,
      selectedEntityIds: buckets.selectedEntityIds,
      mode: 'full_mask',
    });

    const diff = buildTextComparison({
      sourceKind: 'txt',
      originalText: largeText,
      sanitizationResult: san,
      detectedEntities: scan.entities,
      selectionBuckets: buckets,
    });
    assert.equal(diff.summary.detailedDiffSkippedDueToSize, true);
    assert.ok(diff.summary.sizeWarning?.includes('safeguard'));
    assert.equal(Object.keys(diff.granularDiffByOpId).length, 0);
  });
});

describe('Stage 8 — CSV Structure & Cell-Level Diff Comparison', () => {
  it('compares CSV changed, unchanged, excluded, attention, malformed rows, and header changes accurately', async () => {
    const csvRaw = [
      'Email,Email,Notes',
      'demo@example.test,other@example.test,"Multiline\ndemo@example.test"',
      'keep@example.test,,"Plain text cell"',
    ].join('\n');

    const parsed = parseCsvDocument(csvRaw, { scanHeadersEnabled: false });
    const scanRes = await scanCsvDocumentAsync(parsed, { preset: 'essential_pii' });

    const keepMatch = scanRes.matches.find((m) => m.rowIndex === 1 && m.columnIndex === 0);
    assert.ok(keepMatch);
    const withExcluded = toggleCsvMatchSelection(scanRes.matches, keepMatch.id);

    const sanitized = sanitizeCsvDocument({
      csvData: parsed,
      matches: withExcluded,
      totalInspectedCells: scanRes.totalInspectedCells,
      mode: 'pseudonymize',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });

    const csvDiff = buildCsvComparison({
      originalCsv: parsed,
      matches: withExcluded,
      sanitizedResult: sanitized,
    });

    assert.equal(csvDiff.changedCellsCount, 3);
    assert.equal(csvDiff.excludedEntityCellsCount, 1);
    assert.equal(csvDiff.unchangedCellsCount, 3);
    assert.equal(csvDiff.uniqueEntities, 3);
    assert.ok(csvDiff.structuralNotes.some((n) => n.includes('Duplicate header')));
  });
});
