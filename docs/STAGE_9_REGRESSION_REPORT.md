# NULVYRA — Stage 9 Regression QA Report

**Verification Scope:** Post-final-edit automated unit/integration/security tests + headless Chromium CDP browser E2E, responsive layout verification (`320px`, `390px`, `412px`, `768px`, `1280px`, `1440px`), keyboard navigation, XSS/privacy isolation, and reduced-motion verification.

---

## 1. Automated Verification Commands (After Final Edit)

| Command | Result | Exact Observed Metrics |
| :--- | :--- | :--- |
| `npm run typecheck` (`tsc -b`) | Passed | `0` errors |
| `npm run lint` (`eslint .`) | Passed | `0` errors, `0` warnings |
| `npm run build` (`vite build`) | Passed | `2,347` modules transformed in `734 ms` |
| `npm test` (`node --test`) | Passed | **`63 / 63` tests pass across `25` suites (`2,003.26 ms`)**, `0` failures, `0` skipped |
| `npm audit` | Passed | `found 0 vulnerabilities` |

### Automated Suite Breakdown (`npm test`)
- `tests/detection/detection.test.ts` — Mandatory (6) + Advanced India (10) PII detectors, Luhn/IPv6/Date/context validators
- `tests/sanitization/sanitization.test.ts` — Full Mask, Partial Mask policies & safeguards, Consistent Pseudonymization, manual/custom/overlap rules, undo/redo
- `tests/documents/documents.test.ts` — File validation & BOM decoding (UTF-8, UTF-16 LE/BE), TXT/CSV chunk scanning & integrity verification, CSV delimiters/quoting, formula-injection guard & Blob download cleanup
- `tests/comparison/comparison.test.ts` — Raw/TXT/CSV comparison segments, char/word/line diff, excluded/review preservation, large-doc thresholds
- `tests/audit/audit.test.ts` — Unique vs. total counts, opt-in retention safety, JSON/TXT/CSV report generation & date filters
- `tests/security/stage9_hardening.test.ts` *(New in Stage 9)* — XSS-as-data handling, arithmetic (`+1-2`, `+2*3`) & Unicode-padded (`\u00A0=`, `\u200B=`) formula guard, binary/null-byte upload blocks, `Intl.Segmenter` grapheme integrity, ReDoS bounds, 100k O(N log N) diff budget, privacy boundary & Blob cleanup

---

## 2. Live Browser E2E, Responsive & Hardening QA (`stage9_qa.mjs` & `e2e_qa.mjs`)
- **Browser Engine Tested:** Headless Chromium (`chrome-win64` v1243 from Playwright cache) driven via Chrome DevTools Protocol against `vite preview` (`http://localhost:4173`).
  - *Honest Environment Disclosure:* `firefox-1543` and `webkit-2359` binaries exist in the local Playwright cache directory, but the `playwright` / `@playwright/test` JS runner package is not installed in `package.json` (`Stage 9` rule prohibits adding unnecessary dependencies), so automated browser runs executed exclusively in Chromium CDP.
- **Responsive Viewport Matrix (`0px` Horizontal Overflow):**
  - Landing Page (`/`): `320×667` (`320 / 320`, `overflowPx: 0`), `390×844` (`390 / 390`, `overflowPx: 0`), `412×915` (`412 / 412`, `overflowPx: 0`), `768×1024` (`0`), `1280×800` (`0`), `1440×900` (`0`).
    - *Responsive Defect Caught & Fixed in Stage 9:* Tailwind v4 `.inline-flex`/`.flex` cascade overridden `hidden sm:inline-flex` in `LandingNavbar.tsx`, `DashboardHeader.tsx`, and `SplitEditor.tsx`, and missing `min-w-0` + `flex-wrap` in `RedactionModeSelector.tsx` caused `400px` mobile stretch at `320px`. All resolved and re-verified to exact `320px` width!
  - Sanitization Workspace (`/app/sanitize`): `320×667`, `390×844`, `412×915`, `768×1024`, `1280×800`, `1440×900` — all `0` overflow.
  - Activity (`/app/activity`) & Overview (`/app`): `390×844`, `768×1024`, `1280×800`, `1440×900` — all `0` overflow.
- **Interactive Workflows & Exports Verified End-to-End:**
  - Landing hero (`YOUR IDENTITY STAYS YOURS.`), background `#0B0908` (`rgb(11, 9, 8)`), mobile menu drawer toggle, reduced-motion media match (`1e-05s`).
  - Raw Text Full Mask (`[REDACTED]`), Partial Mask (`d***@e******.test`), Pseudonymize (`EMAIL_01`), Side-by-Side / Inline / Char / Word / Line / Summary diff modes, plus stale-invalidation when source text changes.
  - `.txt` file upload (`qa_sample_report.txt`), CRLF preservation, `Integrity Verified`, sanitized TXT download (`qa_sample_report_sanitized.txt`) with zero raw PII.
  - `.csv` file upload (`qa_records.csv` & `stage9_adversarial.csv`), shared pseudonymization (`EMAIL_01`), formula neutralization (`'=1+1`, `'+1-2`, `'\u00A0=1+1`), safe scalar preservation (`-42`), binary `.pdf`-disguised upload rejection (`rejectedPdfMagic: true`).
  - Activity (`/app/activity`) unified operations table keyboard `aria-pressed` selection, Processing Configuration Log (`Not an AI Log`), JSON/TXT/CSV audit downloads verified PII-free.
  - XSS-as-data check (`window.__xssFired === 0`, `<img ...>` rendered literally while co-located email masked), Clear Text reset isolation, `consoleErrorsCount: 0`, `pageExceptionsCount: 0`, `externalNetworkRequestsCount: 0`.
