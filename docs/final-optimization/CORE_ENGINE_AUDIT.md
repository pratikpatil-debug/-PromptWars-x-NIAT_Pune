# Core Engine Audit Report — NULVYRA

## 1. Detection Engine (`src/features/detection/`)

- **Mandatory Detectors:** Email (`emailDetector.ts`), Indian Phone Numbers (`phoneDetector.ts`), IPv4 & IPv6 (`ipDetector.ts`), PAN (`panDetector.ts`), Aadhaar (`aadhaarDetector.ts` — Verhoeff/format handling), Credit Cards (`creditCardDetector.ts` + Luhn validator).
- **Opt-In Advanced India Detectors:** UPI ID, IFSC, Bank Account candidates, Indian Passport, Driving Licence, Vehicle Registration, PIN Code, Date of Birth (with leap-year/ambiguity checks), Address candidates, Person Name (explicitly opt-in disabled by default under `DEFAULT_ADVANCED_ENABLED`).
- **Overlap & Grouping Determinism:**
  - `resolveOverlappingCandidates` weights validation strength (`VALIDATION_WEIGHT`) and specificity so higher-precision spans win cleanly (e.g., UPI beats embedded phone substring; fuller Address span absorbs PIN code; Credit Card beats embedded sub-sequences).
  - `groupDetectedEntities` computes immutable normalized duplicate identities without mutating input strings, preserving exact UTF-16 `startIndex`/`endIndex` offsets across emojis and Indic scripts.
- **Safety Limits & Cancellation:**
  - `DEFAULT_MAX_SCAN_LENGTH = 250_000` characters prevents UI freezes without silent truncation (emits explicit `inputExceededLimit` warning).
  - `detectPiiAsync` supports `AbortSignal` and cooperative micro-yields on large inputs (`> 30_000` chars).
- **Refactoring Note:** Extract duplicate `nowMs()` into shared `src/utils/timing.ts`; internal-only helpers (`isLeapYear`) can be kept non-exported unless imported externally.

## 2. Sanitization Engine (`src/features/sanitization/`)

- **Modes & Registry:**
  - `full_mask`: Strict validated custom mask tokens (`DEFAULT_FULL_MASK_TOKEN = '[REDACTED]'`), rejecting empty, overly long, or markup/angle-bracket unsafe tokens (`validateFullMaskToken`).
  - `partial_mask`: Policy-driven masking (`maskingPolicyRegistry.ts`, `partialMaskEngine.ts`) enforcing `validatePartialPolicy` minimum-hidden-character safeguards across categories, defaulting broad/uncertain types safely to Full Mask.
  - `pseudonymize`: Fresh in-memory per-run `PlaceholderRegistry` with category-namespaced counters (`EMAIL_01`, `PHONE_01`, etc.), linking normalized duplicates deterministically while keeping heuristic candidates unmerged unless exact match.
- **No-Change Semantics:** Explicitly returns `status: 'NO_CHANGES'` with `noChangeReason` (`no_pii_detected`, `none_selected`, `all_excluded`, `requires_review_only`) while keeping input untouched.
- **Manual Redactions & Custom Terms:** Literal custom term matching escapes regex metacharacters safely and resolves overlaps cleanly via `planReplacements` before `outputBuilder` splices from exact UTF-16 coordinates.

## 3. Document Processing Pipeline (`src/features/documents/`)

- **Validation & Decoding (`fileValidator.ts`):** Decodes UTF-8, UTF-8 BOM, UTF-16 LE, UTF-16 BE; rejects invalid byte sequences (`fatal: true`), empty files, oversized files, unsupported extensions, and null-byte/binary payloads disguised as `.txt` or `.csv`.
- **TXT Engine (`txtProcessor.ts`):** Preserves CRLF vs LF line endings and processes large TXT files (`> 260,000` chars) across line-aligned chunks safely.
- **CSV Engine (`csvParser.ts`, `csvSanitizer.ts`, `formulaInjectionGuard.ts`):**
  - Infers delimiters cleanly (`detectCsvDelimiter`) via PapaParse and flags ambiguous delimiters for user confirmation.
  - Neutralizes formula prefixes (`=`, `+`, `-`, `@`, control/zero-width padded formulas) without false positives on safe masked phone numbers or negative numbers.
  - Cross-file/column shared pseudonym consistency and row/integrity verification (`integrityVerifier.ts`) with clean Blob export URL revocation (`documentExporter.ts`).

## 4. Diff Comparison & Privacy-Safe Audit (`src/features/comparison/`, `src/features/audit/`)

- **Diff Engines (`textDiffEngine.ts`, `csvDiffEngine.ts`):** Entity-anchored segment diff + bounded Myers LCS sequence diff (`MAX_LCS_TOKENS`) + `Intl.Segmenter` grapheme-safe splitting (`splitGraphemes`) scaling O(N log N) safely on 100k multi-line inputs.
- **Audit Store & Exporter (`auditRetentionStore.ts`, `auditReportGenerator.ts`):** Enforces `containsForbiddenAuditFields` deep recursive guard blocking `rawText`, `matchedValue`, `fileName`, `customTerms`, and `pseudonymMap` from ever entering local storage or exported JSON/TXT/CSV audit reports. Defaults strictly to ephemeral React memory unless explicitly opted in.
- **Engine Hygiene Targets:** Replace 4 `!` assertions in `textDiffEngine.ts`, remove `JSON.parse` cast in `auditRetentionStore.ts`, centralize `nowMs()`, and prune internal unimported exports.
