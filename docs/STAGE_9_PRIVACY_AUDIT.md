# NULVYRA — Stage 9 Privacy-Boundary Audit Report

**Product:** NULVYRA — *Your Identity Stays Yours.*  
**Audit Goal:** Guarantee 100% browser-local execution, zero sensitive outbound network transmission, strict isolation of raw PII / pseudonym mappings, and verifiable reset/cleanup boundaries.

---

## 1. Outbound Network Boundary Verification
- **Static Code Audit:** Recursive scan across all `.ts` / `.tsx` source files in `src/` confirmed **0 occurrences** of `fetch(`, `XMLHttpRequest`, `WebSocket`, or `navigator.sendBeacon`.
- **HTML & CSS External Surface:** `index.html` and `src/styles/tokens.css` use zero external CDN scripts, stylesheets, telemetry pixels, or webfont imports.
- **Runtime Browser Network Inspection:** Headless Chromium CDP `Network.requestWillBeSent` trace across all Landing, Workspace (`/app/sanitize`), TXT/CSV Upload, Diff Viewer, Activity (`/app/activity`), Overview (`/app`), and Settings (`/app/settings`) flows recorded **`externalNetworkRequestsCount: 0`**.

---

## 2. Browser Storage & Memory-Only Session Guarantees
- **Default Storage Posture (`localStorage`):** `DashboardUIProvider.tsx` keeps workspace documents, raw input, detected entities, sanitization results, pseudonym counters, and audit operations strictly in React memory by default.
  - Verified in headless Chromium at initial load, during raw/TXT/CSV workflows, on `/app/settings`, and after clear/reset: **`localStorage.length === 0`**.
- **`sessionStorage` Inspection:** Chromium runtime recorded `sessionStorage.length === 1` containing solely React Router's scroll position key: `{"react-router-scroll-positions": "{\"default\":0}"}`. Zero user text, filenames, entity values, or pseudonym tokens appear in `sessionStorage` or `indexedDB`.
- **Opt-In Metadata Ledger Hardening (`src/features/audit/storage/auditRetentionStore.ts`):**
  - If a user explicitly opts in via Activity preferences, `saveAuditMetadataSnapshot` stores only operation metadata (`AUDIT_METADATA_STORAGE_KEY`).
  - Stage 9 expanded `FORBIDDEN_AUDIT_KEYS` to block `'rawValue'`, `'pseudonymMap'`, and `'reverseMapping'` alongside `'rawText'`, `'sourceText'`, `'originalText'`, `'sanitizedText'`, `'decodedText'`, `'matchedValue'`, `'customTerms'`, `'placeholderMap'`, `'rawBytes'`, `'fileName'`, `'originalValue'`, and `'sanitizedValue'`.
  - Verified `saveAuditMetadataSnapshot` refuses writes when `optIn === false` and rejects any payload containing forbidden keys.

---

## 3. Pseudonymization & Audit Report Leakage Prevention
- **Operation-Scoped In-Memory Registry:** Pseudonym maps (`EMAIL_01`, `PHONE_01`, etc.) exist strictly within memory during processing/session review and are discarded cleanly on session reset/clear.
- **Generated Consolidated Audit Reports (JSON / TXT / CSV):** Verified in both Node unit tests (`tests/security/stage9_hardening.test.ts`) and headless Chromium (`e2e_qa.mjs` & `stage9_qa.mjs`):
  - Downloaded `nulvyra_audit_report_*.json`, `nulvyra_operations_*.csv`, and `nulvyra_processing_summary_*.txt` contain zero raw PII (`demo@example.test`, `sec.xss@example.test`, `alice@example.test`), zero uploaded filenames (`qa_sample_report.txt`, `qa_records.csv`), and zero pseudonym mappings.

---

## 4. Download Object URL & Reset Isolation Cleanup
- **Temporary Blob URL Revocation (`src/features/documents/export/documentExporter.ts`):** `triggerBrowserFileDownload` always revokes temporary `blob:` URLs inside `finally` via `scheduleCleanup` (`window.setTimeout(..., 1000)` in browser or immediate cleanup in test adapters). Verified explicitly in `tests/security/stage9_hardening.test.ts` (`created === ['blob:nulvyra-test/1']`, `revoked === ['blob:nulvyra-test/1']`).
- **Clear / Reset Isolation:** Headless Chromium test verified clicking `Clear Text` clears raw editor state (`textarea.value === ''`), invalidates stale detection/sanitization results, and leaves `localStorage.length === 0`.
