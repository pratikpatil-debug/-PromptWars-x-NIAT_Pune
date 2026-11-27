# NULVYRA — Technical Architecture Documentation

**Architecture Diagram Sources:**
- Editable SVG Diagram: [`docs/stage-10/assets/nulvyra_architecture.svg`](./assets/nulvyra_architecture.svg)
- Rendered Preview PNG: [`docs/stage-10/assets/architecture_diagram.png`](./assets/architecture_diagram.png)

---

## 1. Execution Model & Stack (Verified from Repository)
NULVYRA is a pure client-side single-page application (SPA) built with:
- **Runtime / UI:** `react` (`19.3.1`), `react-dom` (`19.3.1`), `react-router` (`8.5.3`)
- **Language & Build:** `typescript` (`^6.0.3`, strict `tsc -b`), `vite` (`^8.4.0`), `@tailwindcss/vite` (`^4.3.5`)
- **CSV Engine & Icons:** `papaparse` (`^5.7.1`), `lucide-react` (`^1.81.0`)
- **Backend / Database / AI Services:** **None.** Zero server endpoints, zero external APIs, zero remote fonts or telemetry libraries.

## 2. Routing & Code Splitting (`src/app/router.tsx`)
- `/` (`LandingPage`) inside `MarketingLayout`: hero preview, feature workflow, interactive mode preview, and privacy guarantees.
- Lazy-loaded Dashboard Workspace (`DashboardLayout` wrapper + `DashboardUIProvider` context):
  - `/app` (`DashboardPage`): workspace KPIs, category chart, recent activity, quick links.
  - `/app/sanitize` (`SanitizationPage` -> `SanitizationWorkspaceShell.tsx`): raw text workspace + embedded `DocumentSanitizationWorkspace.tsx` + `ComparisonDiffViewer.tsx`.
  - `/app/activity` (`ActivityPage` -> `ConsolidatedAuditPanel.tsx`): unified raw/TXT/CSV operation ledger, deterministic processing config log (`Not an AI Log`), opt-in retention toggle, JSON/TXT/CSV report exports.
  - `/app/settings` (`SettingsPage`): privacy controls, `Clear Session` buffer wipe, sidebar toggle, reduced-motion override.

## 3. End-to-End Browser Data Flow

```text
User Input (Raw Text in SplitEditor.tsx OR .TXT/.CSV via DocumentDropzone.tsx)
   │
   ├── [If Document] ──► fileValidator.ts (Size limits 2MB/5MB, BOM UTF-8/16, Null-byte & Binary header block)
   │                        ├──► txtProcessor.ts (Line-ending detection CRLF/LF + line-aligned chunk scanning)
   │                        └──► csvParser.ts (PapaParse delimiter detection, duplicate-header tracking, column selection)
   │
   ▼
PII Detection Engine (src/features/detection/engine/detectPii.ts)
   │  • Essential PII (6 mandatory modules): Email, Phone, IPv4/IPv6, PAN, Aadhaar, Credit Card
   │  • Advanced India (10 opt-in modules): UPI, IFSC, Bank Account, Passport, DL, Vehicle, PIN, DOB, Address, Person Name
   │  • Validators: luhn.ts, ipValidator.ts, dateValidator.ts, contextHelpers.ts
   │  • overlapResolver.ts + duplicateGrouper.ts (assigns occurrenceIndex/Total & normalizedIdentityKey)
   │
   ▼
Selection & Control Layer (entitySelectionManager.ts & manualRedactionManager.ts)
   │  • Routes uncertain heuristic entities to `requires_review`
   │  • Supports per-item/category toggle, manual ranges, literal custom terms, memory-only undoRedoManager.ts
   │
   ▼
Sanitization Engine (src/features/sanitization/engine/sanitizationEngine.ts / csvSanitizer.ts)
   │  • fullMaskEngine.ts        -> [REDACTED] or validated custom label
   │  • partialMaskEngine.ts     -> maskingPolicyRegistry.ts safe bounded visibility
   │  • pseudonymizationEngine.ts-> ephemeral placeholderRegistry.ts (EMAIL_01, etc.)
   │
   ▼
Comparison & Diff Engine (src/features/comparison/engine/textDiffEngine.ts & csvDiffEngine.ts)
   │  • Entity-anchored Original vs. Sanitized segments + O(log L) line indexing
   │  • Bounded Myers/LCS with Intl.Segmenter grapheme clustering (`splitGraphemes`)
   │  • CSV row/cell inspection preserving unedited & malformed-row indicators
   │
   ▼
Explicit User Export & Metadata-Only Audit
   ├──► integrityVerifier.ts (verifies zero leaked selected entities + CSV geometry)
   ├──► formulaInjectionGuard.ts (safe_prefix_neutralize on '=', '@', '+/-', Unicode/ctrl pad)
   ├──► documentExporter.ts (Blob creation + temporary URL download + immediate cleanup revocation)
   └──► auditReportGenerator.ts / auditRetentionStore.ts (counts & config metadata only; raw keys blocked)
```

## 4. Storage & Memory Boundary Rules
1. **Default Ephemeral State (`DashboardUIProvider.tsx`):** Draft input text, uploaded file text/matrices, detected entity spans, replacement operations, and pseudonym counters exist strictly in React state and reset cleanly via **Clear Session** or reload.
2. **Audit Metadata Retention (`auditRetentionStore.ts`):** Disabled by default (`localStorage.length === 0` measured in Chromium). When explicitly enabled by the user, `containsForbiddenAuditFields()` recursively blocks any payload containing `rawText`, `sourceText`, `originalText`, `sanitizedText`, `decodedText`, `matchedValue`, `rawValue`, `customTerms`, `placeholderMap`, `pseudonymMap`, `reverseMapping`, `rawBytes`, `fileName`, `originalValue`, or `sanitizedValue`.
3. **Router State (`sessionStorage`):** React Router records only `"react-router-scroll-positions": "{\"default\":0}"` with zero user content.
