# NULVYRA — Official Hackathon Project Pitch

## 1. Opening Statement
**NULVYRA — *Your Identity Stays Yours.*** is a privacy-first, client-side web platform that detects, validates, masks, and pseudonymizes Personally Identifiable Information (PII) inside raw text, `.txt` files, and `.csv` datasets directly in the user's browser—with zero server uploads.

---

## 2. The Problem
Sensitive personal identifiers frequently appear inside ordinary, day-to-day operational text: customer support tickets, debugging traces, exported CSV reports, test records, and shared documentation drafts. Before teams can share these excerpts cleanly with colleagues, bug trackers, or collaborators, those personal identifiers need to be removed or disguised.

## 3. Why Existing Workflows Are Insufficient
- **Manual Redaction Does Not Scale:** Scanning multi-line notes or hundreds of CSV cells by hand takes time, misses duplicate/case-varied entries, and frequently alters structural formatting (quotes, delimiters, or CRLF line endings).
- **Spreadsheet Export Risks:** Copying text or CSV tables carelessly fails to catch formula-injection cells (`=`, `@`, `+1-2`) that execute inside desktop spreadsheet viewers.
- **External Upload Paradox:** Using third-party online redaction utilities or external AI APIs requires transmitting raw sensitive identities outside the user's device first—creating unnecessary network and retention exposure.

---

## 4. The NULVYRA Solution
NULVYRA moves the entire detection, classification, transformation, comparison, and file-export lifecycle inside the user's local browser tab:
1. **Paste or Upload Locally:** Supports freeform plaintext, `.txt` documents, and `.csv` tables.
2. **Deterministic Detection & Validation:** Flags entities with explicit confidence classes and client-side checksum/format checks.
3. **Flexible Sanitization:** Choose between **Full Mask**, **Partial Mask**, or **Consistent Pseudonymization**, with per-occurrence selection, manual span redaction, and custom literal term rules.
4. **Side-by-Side Diff Verification:** Inspect character-, word-, and line-level changes before copying or downloading.
5. **Metadata-Only Audit Summaries:** Generate operational JSON/TXT/CSV processing summaries containing counts and config parameters without raw PII.

---

## 5. Core Implemented Features
- **Preset 1 — Essential PII (Always Active):**
  - Email addresses (case-normalized grouping)
  - Indian mobile phone formats (`+91`, `0`, grouped digits)
  - IPv4 (strict `0–255` octet checks) & IPv6 (full, compressed, mapped)
  - Indian PAN format (`5A-4N-1A`)
  - 12-digit Aadhaar-format numbers (`2–9` leading digit validation)
  - Credit card candidates validated via local **Luhn mod-10** checksum + overlap prioritization
- **Preset 2 — Advanced India (10 Opt-In Contextual & Heuristic Detectors):**
  - UPI ID, IFSC, Bank Account, Indian Passport, Driving Licence, Vehicle Registration, PIN Code, Calendar-Validated Date of Birth, Address, and Person Name (`requires_review` gating for uncertain heuristic spans).
- **Three Sanitization Engines:**
  - `Full Mask` (replaces selected values with `[REDACTED]` or validated custom labels)
  - `Partial Mask` (policy-governed partial visibility with upper exposure guards)
  - `Consistent Pseudonymization` (deterministic session-scoped labels like `EMAIL_01`, shared across duplicates and CSV rows/columns)
- **Smart `.TXT` & `.CSV` Document Engine:**
  - UTF-8 / UTF-8 BOM / UTF-16 LE & BE decoding, magic-byte binary rejection (`%PDF-`, ZIP/OOXML, PNG/JPEG/GIF), and null-byte stream guard.
  - Line-ending style preservation (`CRLF`/`LF`) for `.txt`.
  - PapaParse CSV parsing with delimiter auto-detection (`,`, `;`, `\t`, `|`), column toggle selection, header scanning opt-in, malformed-row protection, and Stage 9 hardened CSV formula-injection neutralization (`safe_prefix_neutralize`).
- **Comparison Diff Viewer & Audit Exports:**
  - Entity-anchored Side-by-Side, Inline, Summary, Word, Character (grapheme-safe via `Intl.Segmenter`), Line, and CSV Cell diff views.
  - In-memory unified operation ledger with JSON, TXT, and CSV audit report exports.

---

## 6. Technical Architecture (Verified Implementation)
Built cleanly with zero backend services or external SDKs:
- **UI & Routing:** React `19.3.1`, React DOM `19.3.1`, React Router `8.5.3` (lazy-loaded dashboard routes `/app`, `/app/sanitize`, `/app/activity`, `/app/settings`), TypeScript `^6.0.3`.
- **Build & Styling:** Vite `^8.4.0`, Tailwind CSS `^4.3.5` + Industrial Ember CSS custom properties (`src/styles/tokens.css`, `globals.css`), `lucide-react` icons, `papaparse` CSV parser.
- **Engine Architecture (`src/features/`):** Isolated modular TypeScript engines for `detection`, `sanitization`, `documents`, `comparison`, `audit`, and `dashboard` session state.
- **Automated Quality & Hardening:** Node built-in test runner (`node --test`) verifying `63 / 63` unit, document, diff, audit, and Stage 9 adversarial security tests, backed by headless Chromium CDP E2E validation.

---

## 7. Privacy Architecture & Verification Boundaries
- **Verified Architectural Controls:** Raw content, parsed tables, detected entities, and pseudonym maps (`EMAIL_01` lookups) live strictly in React component state (`DashboardUIProvider`) and are discarded on `Clear Session` or reload. Optional audit retention is opt-in only and explicitly blocks forbidden raw fields (`rawText`, `matchedValue`, `placeholderMap`, `pseudonymMap`, etc.). Temporary `blob:` URLs for downloads are revoked after export cleanup.
- **Verified Empirical Tests (Stage 9):** Static scan confirmed `0` `dangerouslySetInnerHTML`/`eval` sinks and `0` `fetch`/`XMLHttpRequest`/`WebSocket` calls. Headless Chromium CDP runs observed `0` external network requests and `localStorage.length === 0` by default.
- **Honest Scope:** Client-side browser security cannot override compromised user extensions or physical endpoint malware; CSV neutralization uses standard apostrophe prefixing rather than re-encoding binary spreadsheets.

---

## 8. Realistic Use Cases
- Preparing incident tickets, telemetry excerpts, or support transcripts cleanly before sharing across teams.
- Creating pseudonymized `.csv` bug-reproduction tables while preserving row correlations and neutralising spreadsheet formulas.
- Reviewing documents locally before external publication or demo sharing.
- *(Not positioned for formal HIPAA/GDPR compliance certification without dedicated organizational auditing.)*

---

## 9. Known Limitations
- Processes plaintext, `.txt`, and `.csv` only (no PDF, DOCX, XLSX, or image OCR parsing).
- Pattern and heuristic detectors can produce false positives or miss unlabelled prose identifiers; candidate matches require user review.
- Client-side browser memory thresholds apply (`2 MB` TXT, `5 MB` / `150,000` CSV cells).

---

## 10. Closing
**NULVYRA — *Your Identity Stays Yours.***
