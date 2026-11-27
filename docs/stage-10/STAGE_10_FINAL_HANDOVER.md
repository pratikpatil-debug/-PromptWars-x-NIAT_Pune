# NULVYRA — Final Project Handover Package

**Project:** NULVYRA — *Your Identity Stays Yours.*  
**Version:** `0.1.0` (`package.json`)  
**Status:** Complete, verified across Stages 2–10, ready for hackathon showcase.

---

## 1. Key Repository Locations

| Folder / File | Purpose |
| :--- | :--- |
| `src/` | Complete React 19 + TypeScript browser-local application |
| `src/features/detection/` | Mandatory (6) + Advanced India (10) PII detectors, Luhn/IPv4/IPv6/date validators, overlap/duplicate grouping |
| `src/features/sanitization/` | Full Mask, Partial Mask policies, Consistent Pseudonymization, manual redaction, selection buckets, undo/redo |
| `src/features/documents/` | `.txt`/`.csv` encoding/magic-byte validation, PapaParse processing, formula guard, Blob download cleanup |
| `src/features/comparison/` | O(N log N) entity-anchored Side-by-Side/Inline/Word/Char(grapheme)/Line/CSV cell diff engines |
| `src/features/audit/` | Unified session ledger, config metadata log, opt-in retention store, JSON/TXT/CSV report exports |
| `tests/` | `6` test suites (`63` tests across `25` describe blocks) via `node --test` |
| `demo/` | 100% synthetic hackathon demo text/TXT/CSV files, verified expected results, reset runbook |
| `docs/` | Stage 9 hardening reports (`STAGE_9_*.md`) and complete Stage 10 presentation/pitch/handover package (`docs/stage-10/`) |

---

## 2. Verified Commands Reference

```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Verify static checks & automated tests (63 tests)
npm run typecheck
npm run lint
npm test

# 4. Build production bundle (outputs to dist/)
npm run build

# 5. Launch local production showcase preview (http://localhost:4173)
npm run preview -- --port 4173 --strictPort
```

---

## 3. Presenter Package Quick Links
- **Editable Slides:** [`docs/stage-10/NULVYRA_HACKATHON_PRESENTATION.pptx`](./NULVYRA_HACKATHON_PRESENTATION.pptx)
- **Live Demo Script (3–5 min):** [`docs/stage-10/STAGE_10_DEMO_SCRIPT.md`](./STAGE_10_DEMO_SCRIPT.md)
- **Demo Runbook & Reset:** [`docs/stage-10/STAGE_10_DEMO_RUNBOOK.md`](./STAGE_10_DEMO_RUNBOOK.md)
- **Full Hackathon Pitch:** [`docs/stage-10/STAGE_10_PROJECT_PITCH.md`](./STAGE_10_PROJECT_PITCH.md)
- **Submission & Deployment Guide:** [`docs/stage-10/STAGE_10_SUBMISSION_CHECKLIST.md`](./STAGE_10_SUBMISSION_CHECKLIST.md)
