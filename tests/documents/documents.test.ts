import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { detectPii } from '../../src/features/detection/engine/detectPii.ts';
import { initializeEntitySelections } from '../../src/features/sanitization/selection/entitySelectionManager.ts';
import { cloneDefaultPartialPolicies } from '../../src/features/sanitization/policies/maskingPolicyRegistry.ts';
import {
  DEFAULT_DOCUMENT_LIMITS,
  inspectDocumentBom,
  validateAndDecodeDocument,
} from '../../src/features/documents/validation/fileValidator.ts';
import {
  analyzeTxtDocument,
  detectLineEndingStyle,
  sanitizeTxtDocument,
  scanTxtDocumentAsync,
} from '../../src/features/documents/txt/txtProcessor.ts';
import {
  detectCsvDelimiter,
  parseCsvDocument,
} from '../../src/features/documents/csv/csvParser.ts';
import {
  approveAllCsvReviewMatches,
  sanitizeCsvDocument,
  scanCsvDocumentAsync,
  toggleCsvMatchSelection,
} from '../../src/features/documents/csv/csvSanitizer.ts';
import {
  verifyCsvDocumentIntegrity,
  verifyTxtDocumentIntegrity,
} from '../../src/features/documents/integrity/integrityVerifier.ts';
import {
  applyCsvFormulaPolicy,
  inspectFormulaCellRisk,
} from '../../src/features/documents/export/formulaInjectionGuard.ts';
import {
  buildCsvExportBundle,
  buildSafeSanitizedFileName,
  buildTxtExportBundle,
  triggerBrowserFileDownload,
} from '../../src/features/documents/export/documentExporter.ts';

function encodeUtf16LeWithBom(text: string): Uint8Array {
  const bytes = new Uint8Array(2 + text.length * 2);
  bytes[0] = 0xff;
  bytes[1] = 0xfe;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    bytes[2 + i * 2] = code & 0xff;
    bytes[2 + i * 2 + 1] = (code >> 8) & 0xff;
  }
  return bytes;
}

function encodeUtf16BeWithBom(text: string): Uint8Array {
  const bytes = new Uint8Array(2 + text.length * 2);
  bytes[0] = 0xfe;
  bytes[1] = 0xff;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    bytes[2 + i * 2] = (code >> 8) & 0xff;
    bytes[2 + i * 2 + 1] = code & 0xff;
  }
  return bytes;
}

describe('Suite 1 — File Validation, Encoding Detection & Safeguards', () => {
  it('decodes UTF-8, UTF-8 BOM, UTF-16 LE, and UTF-16 BE accurately with BOM tracking', () => {
    const sample = 'Email: demo@example.test\r\nName: आधार 🛡️';

    const utf8Bytes = new TextEncoder().encode(sample);
    const rUtf8 = validateAndDecodeDocument({
      fileName: 'plain.txt',
      fileSizeBytes: utf8Bytes.byteLength,
      mimeType: 'text/plain',
      bytes: utf8Bytes,
    });
    assert.equal(rUtf8.metadata.validationStatus, 'VALID');
    assert.equal(rUtf8.metadata.detectedEncoding, 'utf-8');
    assert.equal(rUtf8.decodedText, sample);

    const utf8BomBytes = new Uint8Array(3 + utf8Bytes.byteLength);
    utf8BomBytes.set([0xef, 0xbb, 0xbf], 0);
    utf8BomBytes.set(utf8Bytes, 3);
    assert.equal(inspectDocumentBom(utf8BomBytes), 'utf-8-bom');
    const rBom = validateAndDecodeDocument({
      fileName: 'bom.txt',
      fileSizeBytes: utf8BomBytes.byteLength,
      mimeType: 'text/plain',
      bytes: utf8BomBytes,
    });
    assert.equal(rBom.metadata.selectedEncoding, 'utf-8-bom');
    assert.equal(rBom.decodedText, sample);

    const leBytes = encodeUtf16LeWithBom('Contact: demo@example.test');
    const rLe = validateAndDecodeDocument({
      fileName: 'le.txt',
      fileSizeBytes: leBytes.byteLength,
      mimeType: 'text/plain',
      bytes: leBytes,
    });
    assert.equal(rLe.metadata.selectedEncoding, 'utf-16le');
    assert.equal(rLe.decodedText, 'Contact: demo@example.test');

    const beBytes = encodeUtf16BeWithBom('Contact: demo@example.test');
    const rBe = validateAndDecodeDocument({
      fileName: 'be.txt',
      fileSizeBytes: beBytes.byteLength,
      mimeType: 'text/plain',
      bytes: beBytes,
    });
    assert.equal(rBe.metadata.selectedEncoding, 'utf-16be');
    assert.equal(rBe.decodedText, 'Contact: demo@example.test');
  });

  it('rejects invalid UTF-8 byte sequences, empty files, oversized files, unsupported extensions, and disguised binary files', () => {
    // Malformed UTF-8 sequence (0xC3 0x28 is invalid UTF-8)
    const badBytes = new Uint8Array([0x41, 0xc3, 0x28, 0x42]);
    const rBadEnc = validateAndDecodeDocument({
      fileName: 'corrupt.txt',
      fileSizeBytes: badBytes.byteLength,
      mimeType: 'text/plain',
      bytes: badBytes,
    });
    assert.equal(rBadEnc.decodedText, null);
    assert.equal(rBadEnc.metadata.hasEncodingError, true);
    assert.equal(rBadEnc.metadata.validationStatus, 'NEEDS_CONFIRMATION');

    const rEmpty = validateAndDecodeDocument({
      fileName: 'empty.txt',
      fileSizeBytes: 0,
      mimeType: 'text/plain',
      bytes: new Uint8Array(0),
    });
    assert.equal(rEmpty.metadata.validationStatus, 'INVALID');

    const rOversized = validateAndDecodeDocument(
      {
        fileName: 'huge.txt',
        fileSizeBytes: 5_000_000,
        mimeType: 'text/plain',
        bytes: new Uint8Array(10),
      },
      { ...DEFAULT_DOCUMENT_LIMITS, maxTxtBytes: 1000 },
    );
    assert.equal(rOversized.metadata.validationStatus, 'INVALID');
    assert.ok(rOversized.metadata.validationMessage?.includes('exceeds'));

    const rPdfExt = validateAndDecodeDocument({
      fileName: 'statement.pdf',
      fileSizeBytes: 12,
      mimeType: 'application/pdf',
      bytes: new TextEncoder().encode('%PDF-1.7 test'),
    });
    assert.equal(rPdfExt.metadata.validationStatus, 'INVALID');

    // Binary PDF disguised as .txt
    const pdfBytes = new TextEncoder().encode('%PDF-1.7 disguised binary');
    const rDisguised = validateAndDecodeDocument({
      fileName: 'disguised.txt',
      fileSizeBytes: pdfBytes.byteLength,
      mimeType: 'text/plain',
      bytes: pdfBytes,
    });
    assert.equal(rDisguised.metadata.validationStatus, 'INVALID');
    assert.ok(rDisguised.metadata.validationMessage?.includes('%PDF-'));
  });
});

describe('Suite 2 — TXT Detection, Modes, Preservation, Large Files & Integrity', () => {
  it('preserves CRLF/LF line endings, tabs, Unicode, emojis, and transforms via all 3 sanitization modes', async () => {
    const source = 'Lead:\tdemo@example.test\r\nDup: DEMO@example.test\r\nPAN: ABCDE1234F\r\nNote: 🛡️ आधार';
    const meta = analyzeTxtDocument(source);
    assert.equal(meta.lineEndingStyle, 'CRLF');
    assert.equal(detectLineEndingStyle('a\nb'), 'LF');

    const scan = await scanTxtDocumentAsync(source, { preset: 'essential_pii' });
    const buckets = initializeEntitySelections(scan.entities);
    const policies = cloneDefaultPartialPolicies();

    const fullRes = sanitizeTxtDocument({
      sourceText: source,
      detectedEntities: scan.entities,
      selectionBuckets: buckets,
      mode: 'full_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: policies,
    });
    assert.equal(
      fullRes.sanitizedText,
      'Lead:\t[REDACTED]\r\nDup: [REDACTED]\r\nPAN: [REDACTED]\r\nNote: 🛡️ आधार',
    );
    assert.equal(
      verifyTxtDocumentIntegrity({
        originalText: source,
        sanitizationResult: fullRes.sanitizationResult,
        detectedEntities: scan.entities,
        selectionBuckets: buckets,
      }).passed,
      true,
    );

    const partialRes = sanitizeTxtDocument({
      sourceText: source,
      detectedEntities: scan.entities,
      selectionBuckets: buckets,
      mode: 'partial_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: policies,
    });
    assert.equal(
      partialRes.sanitizedText,
      'Lead:\td***@e******.test\r\nDup: D***@e******.test\r\nPAN: AB***XXXXF\r\nNote: 🛡️ आधार',
    );

    const pseudoRes = sanitizeTxtDocument({
      sourceText: source,
      detectedEntities: scan.entities,
      selectionBuckets: buckets,
      mode: 'pseudonymize',
      fullMaskToken: '[REDACTED]',
      partialPolicies: policies,
    });
    assert.equal(
      pseudoRes.sanitizedText,
      'Lead:\tEMAIL_01\r\nDup: EMAIL_01\r\nPAN: PAN_01\r\nNote: 🛡️ आधार',
    );
    // Verify original decoded text remained immutable
    assert.equal(source.includes('demo@example.test'), true);
  });

  it('scans large TXT files (> 260,000 chars) in line-aligned chunks without truncation or broken duplicate grouping', async () => {
    const paddingLine = 'Log entry with zero personal info across standard telemetry lines.\n';
    const block = paddingLine.repeat(4000); // > 260k chars
    const largeSource = `Start email: alpha@example.test\n${block}End duplicate: ALPHA@example.test\n`;
    assert.ok(largeSource.length > 260_000);

    const scan = await scanTxtDocumentAsync(largeSource, { preset: 'essential_pii' });
    assert.equal(scan.inputExceededLimit, false);
    assert.equal(scan.totalOccurrences, 2);
    assert.equal(scan.uniqueEntities, 1);

    const buckets = initializeEntitySelections(scan.entities);
    const pseudo = sanitizeTxtDocument({
      sourceText: largeSource,
      detectedEntities: scan.entities,
      selectionBuckets: buckets,
      mode: 'pseudonymize',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });
    assert.ok(pseudo.sanitizedText.startsWith('Start email: EMAIL_01\n'));
    assert.ok(pseudo.sanitizedText.endsWith('End duplicate: EMAIL_01\n'));
  });
});

describe('Suite 3 — CSV Parsing, Delimiters, Quoting, Headers & Error Detection', () => {
  it('detects comma, semicolon, tab, and pipe delimiters accurately and flags ambiguous delimiters', () => {
    const commaCsv = 'Name,Email,Phone\nAlice,a@example.test,9876543210';
    assert.equal(detectCsvDelimiter(commaCsv).delimiter, ',');

    const semiCsv = 'Name;Email;Phone\nAlice;a@example.test;9876543210';
    assert.equal(detectCsvDelimiter(semiCsv).delimiter, ';');

    const tabCsv = 'Name\tEmail\tPhone\nAlice\ta@example.test\t9876543210';
    assert.equal(detectCsvDelimiter(tabCsv).delimiter, '\t');

    const pipeCsv = 'Name|Email|Phone\nAlice|a@example.test|9876543210';
    assert.equal(detectCsvDelimiter(pipeCsv).delimiter, '|');

    const ambiguousSingleLine = 'Name,Title;Region|Code';
    assert.equal(detectCsvDelimiter(ambiguousSingleLine).confidence, 'ambiguous');
  });

  it('parses quoted commas, escaped quotes, multiline cells, empty cells/rows, uneven rows, missing headers, duplicate headers, and quoting errors', () => {
    const complexCsv = [
      'Email,Email,,Notes',
      'a@example.test,"b@example.test","","Line 1, ""quoted""\nLine 2 🛡️"',
      '',
      'only_one_cell',
    ].join('\n');

    const parsed = parseCsvDocument(complexCsv);
    assert.equal(parsed.columns.length, 4);
    assert.equal(parsed.columns[0]?.isDuplicateHeader, true);
    assert.equal(parsed.columns[1]?.isDuplicateHeader, true);
    assert.equal(parsed.columns[2]?.displayName, 'Column C');
    assert.equal(parsed.rows[0]?.[3], 'Line 1, "quoted"\nLine 2 🛡️');
    assert.equal(parsed.rows[1]?.[0], '');
    assert.ok(parsed.rowIssues.some((issue) => issue.issueType === 'FIELD_COUNT_MISMATCH'));

    const noHeaderParsed = parseCsvDocument('a@example.test,9876543210\nb@example.test,9123456789', {
      hasHeaderRow: false,
    });
    assert.equal(noHeaderParsed.headerCells.length, 0);
    assert.equal(noHeaderParsed.rows.length, 2);
    assert.equal(noHeaderParsed.columns[0]?.displayName, 'Column A');
    assert.equal(noHeaderParsed.columns[1]?.displayName, 'Column B');

    const brokenQuoteCsv = 'Name,Email\nAlice,"unclosed@example.test\nBob,b@example.test';
    const brokenParsed = parseCsvDocument(brokenQuoteCsv);
    assert.ok(brokenParsed.malformedRowIndices.length >= 1);
    assert.ok(brokenParsed.rowIssues.some((i) => i.processingStatus === 'FAILED'));
  });
});

describe('Suite 4 — CSV Column Selection, Header Scanning & Cross-File Shared Pseudonymization', () => {
  it('enforces shared pseudonym consistency across different rows and columns while preserving excluded columns and headers', async () => {
    const csvText = [
      'Email,Email,Notes,PublicID',
      'demo@example.test,other@example.test,"See demo@example.test and Aarav",demo@example.test',
      'DEMO@example.test,demo@example.test,"Call +91 98765 43210",keep@example.test',
    ].join('\n');

    const parsed = parseCsvDocument(csvText);
    // Exclude duplicate column index 3 (PublicID) while keeping col 0, 1, 2 selected
    const updatedCsv = {
      ...parsed,
      columns: parsed.columns.map((c) =>
        c.columnIndex === 3 ? { ...c, selectedForScan: false } : c,
      ),
    };

    const scanRes = await scanCsvDocumentAsync(updatedCsv, { preset: 'essential_pii' });
    const sanitized = sanitizeCsvDocument({
      csvData: updatedCsv,
      matches: scanRes.matches,
      totalInspectedCells: scanRes.totalInspectedCells,
      mode: 'pseudonymize',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });

    // Shared across rows and columns 0, 1, 2
    assert.equal(sanitized.sanitizedRows[0]?.[0], 'EMAIL_01');
    assert.equal(sanitized.sanitizedRows[0]?.[1], 'EMAIL_02');
    assert.equal(sanitized.sanitizedRows[0]?.[2], 'See EMAIL_01 and Aarav');
    assert.equal(sanitized.sanitizedRows[1]?.[0], 'EMAIL_01');
    assert.equal(sanitized.sanitizedRows[1]?.[1], 'EMAIL_01');
    assert.equal(sanitized.sanitizedRows[1]?.[2], 'Call PHONE_01');

    // Excluded column #3 remained 100% untouched
    assert.equal(sanitized.sanitizedRows[0]?.[3], 'demo@example.test');
    assert.equal(sanitized.sanitizedRows[1]?.[3], 'keep@example.test');

    // Default scanHeadersEnabled=false keeps headers untouched
    assert.deepEqual(sanitized.sanitizedHeaderCells, ['Email', 'Email', 'Notes', 'PublicID']);

    // Verify integrity
    const integrity = verifyCsvDocumentIntegrity({
      originalCsv: updatedCsv,
      sanitizedResult: sanitized,
    });
    assert.equal(integrity.passed, true);
  });

  it('supports optional header scanning and selective/review gating on CSV cells', async () => {
    const csvWithPiiHeader = 'demo@example.test,Role\nName: Aarav Sharma,Admin\nother@example.test,User';
    const parsedHeaderScan = parseCsvDocument(csvWithPiiHeader, { scanHeadersEnabled: true });

    const scanRes = await scanCsvDocumentAsync(parsedHeaderScan, {
      preset: 'advanced_india',
      enabledAdvancedCategories: ['person_name'],
    });
    const reviewItem = scanRes.matches.find((m) => m.selectionState === 'requires_review');
    assert.ok(reviewItem);

    // Exclude one detected match manually
    const emailRow2 = scanRes.matches.find((m) => !m.isHeaderCell && m.rowIndex === 1);
    assert.ok(emailRow2);
    const withExcluded = toggleCsvMatchSelection(scanRes.matches, emailRow2.id);

    const sanBeforeReview = sanitizeCsvDocument({
      csvData: parsedHeaderScan,
      matches: withExcluded,
      totalInspectedCells: scanRes.totalInspectedCells,
      mode: 'full_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });
    assert.equal(sanBeforeReview.sanitizedHeaderCells[0], '[REDACTED]');
    assert.equal(sanBeforeReview.sanitizedRows[0]?.[0], 'Name: Aarav Sharma');
    assert.equal(sanBeforeReview.sanitizedRows[1]?.[0], 'other@example.test');

    // Approve heuristic review item
    const approvedMatches = approveAllCsvReviewMatches(withExcluded);
    const sanAfterReview = sanitizeCsvDocument({
      csvData: parsedHeaderScan,
      matches: approvedMatches,
      totalInspectedCells: scanRes.totalInspectedCells,
      mode: 'full_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });
    assert.equal(sanAfterReview.sanitizedRows[0]?.[0], 'Name: [REDACTED]');
  });
});

describe('Suite 5 — Formula-Injection Protection & Safe TXT/CSV Export', () => {
  it('neutralizes dangerous spreadsheet formula prefixes safely without altering ordinary negative numbers or masked phones', () => {
    assert.equal(inspectFormulaCellRisk('=SUM(A1:A5)').suspicious, true);
    assert.equal(inspectFormulaCellRisk('@CMD|calc').suspicious, true);
    assert.equal(inspectFormulaCellRisk(' =1+1').suspicious, true);
    assert.equal(inspectFormulaCellRisk('\t=1+1').suspicious, true);
    assert.equal(inspectFormulaCellRisk('+cmd|calc').suspicious, true);
    assert.equal(inspectFormulaCellRisk('-1+2').suspicious, true);

    assert.equal(inspectFormulaCellRisk('-42').suspicious, false);
    assert.equal(inspectFormulaCellRisk('-12.75').suspicious, false);
    assert.equal(inspectFormulaCellRisk('+XX XXXXX X3210').suspicious, false);
    assert.equal(inspectFormulaCellRisk('Normal note').suspicious, false);

    const parsed = parseCsvDocument('Formula,Balance\n=1+1,-42\n@SUM(1),demo@example.test');
    const safeOut = applyCsvFormulaPolicy({
      headerCells: parsed.headerCells,
      rows: parsed.rows,
      hasHeaderRow: true,
      columns: parsed.columns,
      policy: 'safe_prefix_neutralize',
    });
    assert.equal(safeOut.findings.length, 2);
    assert.equal(safeOut.exportRows[0]?.[0], "'=1+1");
    assert.equal(safeOut.exportRows[0]?.[1], '-42');
    assert.equal(safeOut.exportRows[1]?.[0], "'@SUM(1)");

    const rawOut = applyCsvFormulaPolicy({
      headerCells: parsed.headerCells,
      rows: parsed.rows,
      hasHeaderRow: true,
      columns: parsed.columns,
      policy: 'preserve_raw_with_warning',
    });
    assert.equal(rawOut.findings.length, 2);
    assert.equal(rawOut.exportRows[0]?.[0], '=1+1');
  });

  it('builds valid TXT & CSV Blobs, safe filenames, preserves structure, and cleans up Object URLs', async () => {
    assert.equal(buildSafeSanitizedFileName('report.txt', 'txt'), 'report_sanitized.txt');
    assert.equal(buildSafeSanitizedFileName('records.csv', 'csv', true), 'records_partial_sanitized.csv');

    const txtBundle = buildTxtExportBundle({
      originalFileName: 'notes.txt',
      sanitizedText: 'Line 1\r\n[REDACTED] 🛡️',
      encoding: 'utf-8-bom',
    });
    assert.equal(txtBundle.fileName, 'notes_sanitized.txt');
    assert.equal(txtBundle.mimeType, 'text/plain;charset=utf-8');
    const txtBytes = new Uint8Array(await txtBundle.blob.arrayBuffer());
    assert.deepEqual(Array.from(txtBytes.slice(0, 3)), [0xef, 0xbb, 0xbf]);

    const csvText = 'Name,Email\n"Alice, Jr.",demo@example.test';
    const parsed = parseCsvDocument(csvText);
    const scanRes = await scanCsvDocumentAsync(parsed, { preset: 'essential_pii' });
    const sanCsv = sanitizeCsvDocument({
      csvData: parsed,
      matches: scanRes.matches,
      totalInspectedCells: scanRes.totalInspectedCells,
      mode: 'partial_mask',
      fullMaskToken: '[REDACTED]',
      partialPolicies: cloneDefaultPartialPolicies(),
    });
    const csvBundle = buildCsvExportBundle({
      originalFileName: 'team.csv',
      csvData: parsed,
      sanitizedResult: sanCsv,
      encoding: 'utf-8',
      formulaPolicy: 'safe_prefix_neutralize',
    });
    assert.equal(csvBundle.fileName, 'team_sanitized.csv');
    assert.equal(csvBundle.mimeType, 'text/csv;charset=utf-8');
    assert.ok(csvBundle.serializedContent.includes('"Alice, Jr.",d***@e******.test'));

    // Verify Object URL allocation and explicit revocation cleanup
    let createdCount = 0;
    const revokedUrls: string[] = [];
    let downloadedName = '';
    const dl = triggerBrowserFileDownload(csvBundle, {
      createObjectURL: () => {
        createdCount += 1;
        return 'blob:nulvyra-test-1';
      },
      revokeObjectURL: (url) => {
        revokedUrls.push(url);
      },
      triggerAnchorDownload: (_url, name) => {
        downloadedName = name;
      },
      scheduleCleanup: (fn) => fn(),
    });

    assert.equal(dl.initiated, true);
    assert.equal(createdCount, 1);
    assert.equal(downloadedName, 'team_sanitized.csv');
    assert.deepEqual(revokedUrls, ['blob:nulvyra-test-1']);

    // Quick sanity check calling detectPii directly doesn't break existing detection export
    assert.equal(detectPii('demo@example.test', { preset: 'essential_pii' }).totalOccurrences, 1);
  });
});
