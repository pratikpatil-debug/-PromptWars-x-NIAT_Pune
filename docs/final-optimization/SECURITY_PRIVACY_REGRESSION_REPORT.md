# Security & Privacy Regression Report — NULVYRA

## 1. Privacy Boundary & Client-Side Architecture Check

- **Zero External Transmissions:** Playwright network request monitoring across all routes and live text/TXT/CSV workflows confirmed `0` external network requests.
- **No Unintended Browser Persistence:** Raw input drafts, custom terms, entities, and pseudonym mappings remain strictly in ephemeral React memory. Optional audit persistence defaults strictly to disabled (`optIn: false`) and filters all snapshots through `containsForbiddenAuditFields` (`src/features/audit/storage/auditRetentionStore.ts`), blocking keys such as `rawText`, `matchedValue`, `fileName`, `customTerms`, and `pseudonymMap`.
- **Safe Deserialization Hardening:** Replaced `JSON.parse(raw) as Partial<PersistedAuditSnapshot>` with runtime `isPlainRecord(parsed)` structural validation in `auditRetentionStore.ts` prior to property access.

## 2. Injection & Input Hardening Regression Check

- **XSS Inertness:** Static AST scan confirms `0` instances of `dangerouslySetInnerHTML`, `.innerHTML =`, `eval()`, `new Function()`, or `document.write()` across all `src/` files. Script/HTML payloads are rendered strictly as inert text nodes and covered by `Stage 9 — Suite 1`.
- **Formula Injection Neutralization:** `Stage 9 — Suite 2` and `Suite 5` verify neutralization of dangerous formula prefixes while preserving safe masked numbers and negative numeric values.
- **ReDoS & Resource Limits:** Bounded limits (`DEFAULT_MAX_SCAN_LENGTH = 250_000`, `MAX_DETAILED_TEXT_DIFF_CHARS = 180_000`, `maxCsvCells`, `MAX_LCS_TOKENS = 280`) remain untouched and verified under `Stage 9 — Suite 3`.
- **Audit Lifecycle Accuracy Fix:** Fixed `DocumentSanitizationWorkspace.tsx` so scanning or sanitizing a document no longer triggers `markOperationExported(...)`; verified in Chromium (`/app/activity` confirmed `hasFalseDownloadEvent === false` after TXT & CSV sanitization without download) and in unit test `Suite I`.
