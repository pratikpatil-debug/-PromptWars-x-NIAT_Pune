# NULVYRA — Stage 9 Security Audit Report

**Product:** NULVYRA — *Your Identity Stays Yours.*  
**Audit Scope:** Client-side React/TypeScript execution surface, PII regex safety (ReDoS), file ingestion validation, CSV formula-injection defenses, DOM injection boundaries, and npm dependency vulnerabilities.

---

## 1. Dependency & Build-Time Security Audit
- **Command:** `npm audit`
- **Result:** `found 0 vulnerabilities` across runtime dependencies (`react ^19.3.1`, `react-dom ^19.3.1`, `react-router ^8.5.3`, `lucide-react ^1.81.0`, `papaparse ^5.7.1`) and development dependencies.
- **Asset & Entry Isolation:** Checked `index.html` and `src/styles/tokens.css` directly: zero third-party `<script>`, `<link>` font CDN, or remote analytics endpoints exist. Only local ES module `/src/main.tsx` and local `/favicon.svg` are loaded.

---

## 2. DOM Injection & Script Execution Boundaries (XSS Verification)
- **Static Source Audit:** Recursive search across all `.ts` and `.tsx` files in `src/` confirmed **0 occurrences** of `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function(`, or `document.write`. All user text, highlights (`HighlightedTextPreview.tsx`, `SanitizationOutputPreview.tsx`), diff spans (`ComparisonDiffViewer.tsx`), and CSV table cells (`DocumentSplitPreview.tsx`) render through escaped React text nodes.
- **Automated & Live DOM Adversarial Testing:**
  - Injected `<script>alert("xss")</script>`, `<img src=x onerror="window.__xssFired=99">`, and `<svg onload="evil()">` alongside PII (`sec.xss@example.test`, `alice@example.test`) in raw text and CSV workflows.
  - Verified in headless Chromium (`stage9_qa.mjs`) that `window.__xssFired` remained `0`, raw HTML tags displayed verbatim as harmless text, and co-located PII sanitized cleanly (`s******@e******.test` in raw text; `[REDACTED]` in CSV).

---

## 3. CSV Formula-Injection Hardening (`src/features/documents/export/formulaInjectionGuard.ts`)

### Findings Identified & Remediated
1. **Arithmetic Expression Bypass (`+1-2`, `+10-20`, `+2*3`):** Previously `/^\+[0-9X*][0-9X* .-]*$/` permitted unmasked arithmetic payloads starting with `+` (`+1-2`, `+2*3`). Fixed so `+`-prefixed cells only bypass prefix neutralization when they match space-separated international phone tokens (`^\+\d{1,3}(?:\s+\d{2,10})+$`) or contain explicit masking characters (`X` or `*{2,}`) without embedded arithmetic operators.
2. **Unicode Whitespace & Zero-Width Evasion (`\u00A0=1+1`, `\u200B=SUM(A1)`, `\uFEFF+cmd|calc`):** Previously only checked ASCII `charCodeAt <= 32`. Added `isLeadingFormulaPadCharCode()` handling NBSP (`0x00A0`), Unicode spaces (`0x2000–0x200F`, `0x2028–0x202F`, `0x205F`, `0x3000`), and BOM/zero-width joiners (`0xFEFF`).
3. **Hidden ASCII Control Characters:** Added `hasAsciiControlChar()` (`code < 32`) catching leading `\t`, `\r`, `\n`, or `\0` even after leading spaces.
4. **Preserved Non-Triggers:** Ordinary negative numbers (`-42`, `-12.75`) and masked phone numbers (`+XX XXXXX X3210`, `+91 ****1234`, `+91 9876543210`) remain unaltered (`tests/documents/documents.test.ts` + `tests/security/stage9_hardening.test.ts`).

---

## 4. Document Ingestion & Resource Limits (`src/features/documents/validation/fileValidator.ts`)
- Enforced conservative local browser ceilings: `maxTxtBytes = 2 MB`, `maxCsvBytes = 5 MB`, `maxCsvCells = 150,000`.
- Verified magic-byte binary header rejection for disguised `.txt`/`.csv` uploads (`%PDF-`, `PK\x03\x04` ZIP/DOCX/XLSX, PNG, JPEG, GIF) in unit tests and live headless Chromium (`rejectedPdfMagic: true`).
- Verified null-byte (`\u0000`) stream rejection (`validationStatus: 'NEEDS_CONFIRMATION'`, `decodedText: null`) and malformed CSV row preservation rather than silent data corruption.

---

## 5. Regex Denial-of-Service (ReDoS) Review Across All 17 Detector Modules
- Audited every mandatory (`emailDetector.ts`, `phoneDetector.ts`, `ipDetector.ts`, `creditCardDetector.ts`, `aadhaarDetector.ts`, `panDetector.ts`) and advanced (`addressDetector.ts`, `bankAccountDetector.ts`, `contextHelpers.ts`, `dateOfBirthDetector.ts`, `drivingLicenceDetector.ts`, `ifscDetector.ts`, `passportDetector.ts`, `personNameDetector.ts`, `pinCodeDetector.ts`, `upiDetector.ts`, `vehicleRegistrationDetector.ts`) detector file.
- Tightened `DATE_PATTERN` in `src/features/detection/detectors/advanced/dateOfBirthDetector.ts` from `[a-z]*[ ,-]+` to `[a-z]{0,9}[ ,-]{1,3}`.
- Measured adversarial 3,000–10,000 character probes under `advanced_india`: all 7 probes completed between `0.25 ms` and `7.12 ms`.

---

## 6. Security Residual & Known Operational Scope
- `Safe CSV export` uses standard leading-apostrophe (`'`) neutralization (`safe_prefix_neutralize`), which protects common spreadsheet viewers when opening exported CSV files, while users switching manually to `preserve_raw_with_warning` assume raw export risk explicitly.
- **Unresolved Critical/High Vulnerabilities:** `0`.
