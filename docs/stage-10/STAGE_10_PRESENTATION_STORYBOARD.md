# NULVYRA — Presentation Storyboard & Visual Design Spec

**Editable Deck:** `docs/stage-10/NULVYRA_HACKATHON_PRESENTATION.pptx`  
**Slide Count:** `8` slides (`16:9` widescreen, `13.333" × 7.5"`)  
**Theme System:** Industrial Ember (locked verbatim from `src/styles/tokens.css`)

| Visual Attribute | Deck Implementation |
| :--- | :--- |
| Background Canvas | `#0B0908` solid canvas on every slide |
| Content Cards & Elevated Frames | `#171310` fill + `#382D27` `1.25pt` rounded border (`#201A16` / `#D17B55` for highlighted panels) |
| Primary Brand Accent | `#D17B55` bright copper section bars, eyebrows, active pipeline borders |
| Status Accents | `#8CB394` verified evidence, `#E2B370` warnings/limits, `#E07D75` problem exposure |
| Typography Hierarchy | Bold clean sans headers (`Calibri` / sans fallback), monospace metadata eyebrows/counters (`Consolas`) |

## Slide-by-Slide Storyboard & Visual Assets

| Slide | Section Title | Layout Structure | Visual Asset Embedded | Presenter Focus Cue |
| :---: | :--- | :--- | :--- | :--- |
| **01** | **NULVYRA** | Asymmetric hero split: brand pitch + local promise card left; live product hero right | [`landing_hero.png`](./assets/landing_hero.png) | Core mission & browser-local premise |
| **02** | **The Problem** | 3 equal vertical risk cards + bottom framing callout bar | Native Industrial Ember cards | Relatable support-ticket/CSV sharing risk |
| **03** | **Our Solution** | 5-stage horizontal numbered workflow cards + 3 bottom engineering pillar cards | Native 5-step card chain | Show how each step keeps user control |
| **04** | **Core Capabilities** | Left capability specification card + right full workspace capture | [`workspace_detection_diff.png`](./assets/workspace_detection_diff.png) | Explain Luhn checksum, noise rejection & modes |
| **05** | **How It Works** | Full-bleed framed client-side architecture blueprint | [`architecture_diagram.png`](./assets/architecture_diagram.png) | Point at strict browser boundary box |
| **06** | **Privacy by Design** | Balanced 2-column matrix separating Architecture vs. Tested Stage 9 Evidence | Native structured contrast panels | Distinguish design intent from verified telemetry |
| **07** | **Live Product Demo** | Side-by-side raw diff & CSV inspection screenshots + 4-step demo flow strip | [`workspace_comparison_diff.png`](./assets/workspace_comparison_diff.png), [`document_csv_sanitization.png`](./assets/document_csv_sanitization.png) | Transition straight into live browser demo |
| **08** | **Impact & Closing** | Impact vs. honest limitations split + centered closing tagline banner | Native cards + `#D17B55` closing band | Close transparently with `Your Identity Stays Yours.` |

## Auxiliary Captured Showcase Assets
- [`dashboard_overview.png`](./assets/dashboard_overview.png) — Overview KPI cards (`/app`)
- [`activity_audit_dashboard.png`](./assets/activity_audit_dashboard.png) — Metadata-only consolidated audit & export view (`/app/activity`)
