import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  detectPii,
  detectPiiAsync,
} from '../../src/features/detection/engine/detectPii.ts';
import {
  ALL_ADVANCED_TYPES,
  DEFAULT_ADVANCED_ENABLED,
  SYNTHETIC_MULTI_PII_SAMPLE,
} from '../../src/features/detection/engine/detectorRegistry.ts';
import { validateLuhn } from '../../src/features/detection/validators/luhn.ts';
import { isValidIPv4, parseIPv6 } from '../../src/features/detection/validators/ipValidator.ts';
import { isValidCalendarDate } from '../../src/features/detection/validators/dateValidator.ts';

describe('Mandatory Detectors — Email', () => {
  it('detects standard emails, subdomains, uppercase/lowercase, and surrounding punctuation', () => {
    const text =
      'Reach <Demo.User+tag@Sub.Example.Test>, or ADMIN@NULVYRA.ORG.IN. Trailing period ignored.';
    const res = detectPii(text, { preset: 'essential_pii' });
    const emails = res.entities.filter((e) => e.entityType === 'email');

    assert.equal(emails.length, 2);
    assert.equal(emails[0]?.matchedValue, 'Demo.User+tag@Sub.Example.Test');
    assert.equal(emails[1]?.matchedValue, 'ADMIN@NULVYRA.ORG.IN');
    assert.equal(text.slice(emails[0]!.startIndex, emails[0]!.endIndex), emails[0]!.matchedValue);
    assert.equal(text.slice(emails[1]!.startIndex, emails[1]!.endIndex), emails[1]!.matchedValue);
  });

  it('rejects malformed email-like strings and recognizes duplicates across case variations', () => {
    const text =
      'Bad: user..name@example.com @missing.org user@invalid . Contact demo@example.test and DEMO@example.test.';
    const res = detectPii(text, { preset: 'essential_pii' });
    const emails = res.entities.filter((e) => e.entityType === 'email');

    assert.equal(emails.length, 2);
    assert.equal(res.uniqueEntities, 1);
    assert.equal(res.totalOccurrences, 2);
    assert.equal(emails[0]?.occurrenceIndex, 1);
    assert.equal(emails[0]?.occurrenceTotal, 2);
    assert.equal(emails[1]?.occurrenceIndex, 2);
    assert.equal(emails[1]?.occurrenceTotal, 2);
  });
});

describe('Mandatory Detectors — Indian Phone Numbers', () => {
  it('detects supported Indian mobile formats (+91, 0 prefix, spaces, hyphens)', () => {
    const text =
      'Call +91 98765 43210, +91-9876543210, 09123456789, or 987-654-3210.';
    const res = detectPii(text, { preset: 'essential_pii' });
    const phones = res.entities.filter((e) => e.entityType === 'phone');

    assert.equal(phones.length, 4);
    assert.equal(phones[0]?.normalizedIdentityKey, '+919876543210');
    assert.equal(phones[1]?.normalizedIdentityKey, '+919876543210');
    assert.equal(phones[0]?.occurrenceTotal, 3);
    assert.equal(phones[2]?.normalizedIdentityKey, '+919123456789');
  });

  it('rejects non-Indian prefixes, short numbers, and avoids partial matches in longer IDs', () => {
    const text = 'Order 1234567890, Pin 411045, Date 2026-09-87654, ID 9876543210123456';
    const res = detectPii(text, { preset: 'essential_pii' });
    const phones = res.entities.filter((e) => e.entityType === 'phone');

    assert.equal(phones.length, 0);
  });
});

describe('Mandatory Detectors — IPv4 and IPv6 Addresses', () => {
  it('validates IPv4 octets strictly and handles ports/punctuation', () => {
    assert.equal(isValidIPv4('192.0.2.44'), true);
    assert.equal(isValidIPv4('0.0.0.0'), true);
    assert.equal(isValidIPv4('999.1.1.1'), false);
    assert.equal(isValidIPv4('01.02.03.04'), false);

    const text = 'Allow 192.0.2.44:8080 and 10.0.0.1. Reject 256.10.1.1 and 1.2.3.4.5.';
    const res = detectPii(text, { preset: 'essential_pii' });
    const ips = res.entities.filter((e) => e.entityType === 'ip');

    assert.equal(ips.length, 2);
    assert.equal(ips[0]?.matchedValue, '192.0.2.44');
    assert.equal(ips[1]?.matchedValue, '10.0.0.1');
    assert.ok(res.rejectedCandidates.some((r) => r.entityType === 'ip'));
  });

  it('validates full, compressed, and IPv4-mapped IPv6 while ignoring clock timestamps', () => {
    assert.equal(parseIPv6('2001:0db8:0000:0000:0000:ff00:0042:8329').valid, true);
    assert.equal(parseIPv6('2001:db8:85a3::8a2e:370:7334').valid, true);
    assert.equal(parseIPv6('::1').valid, true);
    assert.equal(parseIPv6('::ffff:192.0.2.128').valid, true);
    assert.equal(parseIPv6('2001:::1').valid, false);

    const text =
      'Time 14:30:05 | Node 2001:db8:85a3::8a2e:370:7334 | Full 2001:0db8:0000:0000:0000:ff00:0042:8329 | Bad 2001:::1';
    const res = detectPii(text, { preset: 'essential_pii' });
    const ips = res.entities.filter((e) => e.entityType === 'ip');

    assert.equal(ips.length, 2);
    assert.equal(ips[0]?.subCategoryDetail, 'IPv6 (Compressed)');
    assert.equal(ips[1]?.subCategoryDetail, 'IPv6 (Full)');
  });
});

describe('Mandatory Detectors — Indian PAN & Aadhaar Format', () => {
  it('detects case-insensitive PAN candidates with strict boundaries and duplicate grouping', () => {
    const text = 'PAN: abcde1234f, duplicate ABCDE1234F, invalid XABCDE1234FZ and ABCD1234F.';
    const res = detectPii(text, { preset: 'essential_pii' });
    const pans = res.entities.filter((e) => e.entityType === 'pan');

    assert.equal(pans.length, 2);
    assert.equal(pans[0]?.normalizedIdentityKey, 'ABCDE1234F');
    assert.equal(pans[0]?.occurrenceTotal, 2);
  });

  it('detects compact and grouped Aadhaar-format numbers while rejecting invalid length/prefix/mixed separators', () => {
    const text =
      'Valid: 234567890123, 2345 6789 0123, 2345-6789-0123. Invalid: 034567890123, 1345 6789 0123, 2345 6789-0123, 23456789012.';
    const res = detectPii(text, { preset: 'essential_pii' });
    const aadhaars = res.entities.filter((e) => e.entityType === 'aadhaar');

    assert.equal(aadhaars.length, 3);
    assert.equal(aadhaars[0]?.occurrenceTotal, 3);
    assert.equal(aadhaars[0]?.validationStatus, 'FORMAT_MATCH');
  });
});

describe('Mandatory Detectors — Credit Cards & Luhn Checksum Validation', () => {
  it('validates Luhn checksum independently and rejects Luhn-invalid candidates', () => {
    assert.equal(validateLuhn('4111111111111111'), true);
    assert.equal(validateLuhn('4111111111111112'), false);
    assert.equal(validateLuhn('378282246310005'), true);

    const text =
      'Valid: (4111-1111-1111-1111) and 3782 822463 10005. Invalid: 4111-1111-1111-1112. Too long: 41111111111111111234.';
    const res = detectPii(text, { preset: 'essential_pii' });
    const cards = res.entities.filter((e) => e.entityType === 'credit_card');

    assert.equal(cards.length, 2);
    assert.equal(cards[0]?.validationStatus, 'CHECKSUM_VALID');
    assert.equal(cards[0]?.checksumDetail?.luhnValid, true);
    assert.equal(cards[0]?.checksumDetail?.statusLabel, 'Checksum valid');

    const rejectedCards = res.rejectedCandidates.filter((r) => r.entityType === 'credit_card');
    assert.equal(rejectedCards.length, 1);
    assert.equal(rejectedCards[0]?.validationStatus, 'CHECKSUM_INVALID');
    assert.equal(rejectedCards[0]?.checksumDetail?.luhnValid, false);
  });

  it('prevents Aadhaar or Phone sub-matches inside a valid 16-digit credit card sequence', () => {
    const text = 'Card: 4111 1111 1111 1111';
    const res = detectPii(text, { preset: 'essential_pii' });
    assert.equal(res.entities.length, 1);
    assert.equal(res.entities[0]?.entityType, 'credit_card');
  });
});

describe('Advanced Indian PII Detectors (Opt-in)', () => {
  it('does not trigger advanced detectors under essential_pii preset', () => {
    const text = 'UPI: demo.user@okaxis | IFSC: SBIN0001234 | Account No: 12345678901234';
    const res = detectPii(text, { preset: 'essential_pii' });
    assert.equal(res.entities.length, 0);
  });

  it('detects all 10 advanced Indian PII categories accurately with false-positive guards', () => {
    assert.equal(isValidCalendarDate(14, 8, 1996), true);
    assert.equal(isValidCalendarDate(31, 2, 1996), false);

    const res = detectPii(SYNTHETIC_MULTI_PII_SAMPLE, {
      preset: 'advanced_india',
      enabledAdvancedCategories: ALL_ADVANCED_TYPES,
    });

    const foundTypes = new Set(res.entities.map((e) => e.entityType));
    for (const mandatory of ['email', 'phone', 'ip', 'pan', 'aadhaar', 'credit_card'] as const) {
      assert.ok(foundTypes.has(mandatory), `Expected mandatory category ${mandatory}`);
    }
    for (const adv of ALL_ADVANCED_TYPES) {
      assert.ok(foundTypes.has(adv), `Expected advanced category ${adv}`);
    }

    // Verify invalid DOB (31/02/1996) was rejected cleanly
    assert.ok(res.rejectedCandidates.some((r) => r.entityType === 'date_of_birth'));
    // Verify Person Name detector only accepts Aarav Sharma, not "Case #DEMO-501"
    const names = res.entities.filter((e) => e.entityType === 'person_name');
    assert.equal(names.length, 1);
    assert.equal(names[0]?.matchedValue, 'Aarav Sharma');
  });

  it('keeps UPI distinct from email and avoids flagging unlabelled numbers/dates', () => {
    const text =
      'Email: ops@example.test | Account reference: 123456789012 without label | Date: 15/08/2020 | Order #411045 | Name: Support Department';
    const res = detectPii(text, {
      preset: 'advanced_india',
      enabledAdvancedCategories: ALL_ADVANCED_TYPES,
    });

    assert.equal(res.entities.filter((e) => e.entityType === 'upi_id').length, 0);
    assert.equal(res.entities.filter((e) => e.entityType === 'bank_account').length, 0);
    assert.equal(res.entities.filter((e) => e.entityType === 'date_of_birth').length, 0);
    assert.equal(res.entities.filter((e) => e.entityType === 'pin_code').length, 0);
    assert.equal(res.entities.filter((e) => e.entityType === 'person_name').length, 0);
    assert.equal(res.entities.filter((e) => e.entityType === 'email').length, 1);
  });

  it('keeps person_name opt-in disabled in default advanced list', () => {
    assert.equal(DEFAULT_ADVANCED_ENABLED.includes('person_name'), false);
  });
});

describe('Engine-Wide Guarantees — Offsets, Overlap, Limits, and Cancellation', () => {
  it('preserves exact UTF-16 offsets around Unicode characters and multi-line whitespace', () => {
    const text = '🛡️ User — 😊\n  Contact: demo@example.test\n  IP: 192.0.2.99';
    const res = detectPii(text, { preset: 'essential_pii' });

    assert.equal(res.entities.length, 2);
    for (const entity of res.entities) {
      assert.equal(text.slice(entity.startIndex, entity.endIndex), entity.matchedValue);
    }
    assert.equal(res.entities[0]?.lineNumber, 2);
    assert.equal(res.entities[1]?.lineNumber, 3);
  });

  it('handles empty input and large-input threshold cleanly without silent truncation', () => {
    const empty = detectPii('');
    assert.equal(empty.totalOccurrences, 0);
    assert.equal(empty.inputExceededLimit, false);

    const oversized = 'a'.repeat(500);
    const overRes = detectPii(oversized, { preset: 'essential_pii', maxInputLength: 100 });
    assert.equal(overRes.inputExceededLimit, true);
    assert.equal(overRes.warnings.length, 1);
    assert.equal(overRes.scannedLength, 0);
  });

  it('resolves overlapping matches deterministically (UPI beats embedded phone; Address absorbs PIN)', () => {
    const text = 'UPI: 9876543210@ybl\nAddress: Flat 402, Amber Road, Pune 411045';
    const res = detectPii(text, {
      preset: 'advanced_india',
      enabledAdvancedCategories: ['upi_id', 'address', 'pin_code'],
    });

    assert.equal(res.entities.length, 2);
    assert.equal(res.entities[0]?.entityType, 'upi_id');
    assert.ok(res.entities[0]?.suppressedCandidates?.some((s) => s.entityType === 'phone'));
    assert.equal(res.entities[1]?.entityType, 'address');
    assert.ok(res.entities[1]?.suppressedCandidates?.some((s) => s.entityType === 'pin_code'));
  });

  it('supports async cancellation via AbortSignal', async () => {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      detectPiiAsync(SYNTHETIC_MULTI_PII_SAMPLE, { preset: 'essential_pii' }, controller.signal),
      /AbortError|cancelled/i,
    );
  });

  it('processes large text (100,000 chars) accurately, deterministically, and without mutating whitespace', () => {
    const padding = 'Regular log line without sensitive fields.\n'.repeat(2300);
    const largeInput = `${padding}  Alert: demo@example.test   |   +91 98765 43210  \n${padding}`;
    assert.ok(largeInput.length > 100_000);

    const first = detectPii(largeInput, { preset: 'essential_pii' });
    const second = detectPii(largeInput, { preset: 'essential_pii' });

    assert.equal(first.inputExceededLimit, false);
    assert.equal(first.entities.length, 2);
    assert.equal(second.entities.length, 2);
    assert.equal(first.entities[0]?.startIndex, second.entities[0]?.startIndex);
    assert.equal(
      largeInput.slice(first.entities[0]!.startIndex, first.entities[0]!.endIndex),
      'demo@example.test',
    );
    assert.equal(
      largeInput.slice(first.entities[1]!.startIndex, first.entities[1]!.endIndex),
      '+91 98765 43210',
    );
  });

  it('flags ambiguous DD/MM vs MM/DD dates and avoids false positives on generic prose', () => {
    const text =
      'DOB: 04/05/1996 | HTTP 200 OK | Release v2.4.12 | Ticket #411045 | Order 9876543210123456';
    const res = detectPii(text, {
      preset: 'advanced_india',
      enabledAdvancedCategories: ALL_ADVANCED_TYPES,
    });

    assert.equal(res.entities.length, 1);
    assert.equal(res.entities[0]?.entityType, 'date_of_birth');
    assert.ok(res.entities[0]?.contextInformation?.includes('Ambiguous'));
  });
});
