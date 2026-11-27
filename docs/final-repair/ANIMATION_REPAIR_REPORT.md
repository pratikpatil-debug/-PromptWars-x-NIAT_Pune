# NULVYRA — Animation & Live Transition Repair Report

## 1. Root Causes Identified

1. **Dashboard-scoped motion state wiped on route navigation:** Previously `DashboardUIProvider.tsx` managed a two-state boolean (`reducedMotionOverride`) inside `/app*` and deleted `document.documentElement.dataset.reducedMotion` on unmount, discarding user accessibility choices when navigating back to `/`.
2. **OS `prefers-reduced-motion` override collision in CSS:** Global stylesheet media rules unconditionally flattened all animation and transition durations when OS reduced-motion was enabled, leaving no clean mechanism to honor an explicit user **Full Motion** choice.
3. **Static output container & missing state transitions:** `SanitizationOutputPreview` reused the same container across updates without re-keying transitions, and scanning states lacked a visual progress beam (`nv-scan-beam`).
4. **Static hero glow, ambient grid, and one-shot preview:** Hero atmospheric layers were static after initial mount (`ProductPreview` stopped after a single 2.2s pass and lacked scanning feedback during classification).

## 2. Architecture & Visual Motion Repairs

- **Root-level Motion Controller (`src/features/motion/MotionProvider.tsx`, `src/features/motion/motionContextValue.ts`, `src/app/providers.tsx`):**
  - Mounted `MotionProvider` at the application root above route outlets so `data-motion` (`system` | `full` | `reduced`) and `data-reduced-motion` (`true` | `false`) persist seamlessly across `/`, `/app`, `/app/sanitize`, `/app/activity`, and `/app/settings`.
  - Listens reactively to `window.matchMedia('(prefers-reduced-motion: reduce)')` changes.
- **GPU-Composited CSS Motion System (`src/styles/globals.css`, `src/components/motion/MotionPrimitives.tsx`):**
  - Implemented `PageTransition`, `MotionSection`, `StaggerContainer`, `StaggerItem`, `AnimatedStatus`, `AnimatedOutput`, and `AnimatedNumber` (race-safe `requestAnimationFrame` integer interpolation).
  - Configured `.nv-ambient-grid` (`nv-grid-drift` `28s`), `.nv-glow-drift` (`10s` alternate transform/opacity glow), `.nv-hero-enter` (`520ms`), `.nv-page-enter` (`420ms`), `.nv-swap-enter` (`300ms`), `.nv-output-reveal` (`480ms` keyed output settle), `.nv-bar-enter` (`540ms`), and `.nv-scan-beam` (`1.25s` copper sweep during active detection).
  - Scoped `@media (prefers-reduced-motion: reduce)` with `:root:not([data-motion="full"])` so explicit `Full Motion` overrides OS reduced motion while `System` and `Reduced Motion` honor suppression cleanly.
- **Viewport & Component Upgrades:**
  - Updated `src/hooks/useInView.ts` (`threshold = 0.05`, `rootMargin = '0px 0px -12px 0px'`, initial `requestAnimationFrame` viewport reveal check) so route revisits never leave scrolled cards invisible (`opacity: 0`).
  - Enhanced `LandingPage.tsx`, `ProductPreview.tsx` (repeatable cycle + `.nv-scan-beam`), `HeroPrivacyVisual.tsx`, `WorkflowStep.tsx`, `RedactionModeSelector.tsx`, `WorkspacePreviewShowcase.tsx`, `DashboardLayout.tsx`, `MarketingLayout.tsx`, `KPIStatCard.tsx`, `Timeline.tsx`, `EntityResultsTable.tsx`, `DocumentDropzone.tsx`, and `DocumentSanitizationWorkspace.tsx`.

## 3. Verified Live Motion Evidence

Measured via headless Chromium against `http://localhost:5173/`:

- Landing `.nv-glow-drift` transform actively mutated across animation frames (`glowTransformChanged: true`).
- Landing `ProductPreview` actively progressed across timed phases (`previewAnimated: true`) and interactive `Partial Mask` tab revealed `#mode-panel-partial_mask` with `animationName: "nv-output-reveal"`.
- Computed CSS animations verified active in standard `system` mode:
  - `.nv-ambient-grid`: `nv-grid-drift` (`28s`)
  - `.nv-glow-drift`: `nv-glow-drift` (`10s`)
  - `.nv-page-enter`: `nv-enter-up` (`0.42s`)
  - `.nv-hero-enter`: `nv-enter-up` (`0.52s`)
  - `.nv-output-reveal`: `nv-output-reveal` (`0.48s`)
  - `.nv-bar-enter`: `nv-bar-grow` (`0.54s`)
  - `.nv-swap-enter`: `nv-swap-in` (`0.3s`)
- Zero `nv-scroll-reveal` elements remained stuck at low opacity across all routes on desktop (`1440px`) and mobile (`390px`).
