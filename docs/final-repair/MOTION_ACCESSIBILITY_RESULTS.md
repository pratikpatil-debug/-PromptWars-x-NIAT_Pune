# NULVYRA — 3-State Motion Preference & Accessibility Results

## 1. Settings Radiogroup & Keyboard Verification

In `src/pages/SettingsPage.tsx`, the accessibility card renders an explicit 3-option `role="radiogroup"` (`aria-label="Motion preference"`):

1. **System** (`data-motion="system"`): Follows OS/browser `(prefers-reduced-motion: reduce)` dynamically via `matchMedia` change events.
2. **Full Motion** (`data-motion="full"`): Explicitly enables full UI transitions and animations across all routes even when OS reduced-motion is enabled.
3. **Reduced Motion** (`data-motion="reduced"`): Explicitly suppresses non-essential animations regardless of OS setting.

Arrow key navigation (`ArrowRight` / `ArrowLeft`) moves selection and keyboard focus between radio buttons cleanly.

## 2. Measured Browser State Matrix (Chromium CDP Emulated Media)

| User Setting | Emulated OS `prefers-reduced-motion` | Observed `data-motion` | Observed `data-reduced-motion` | Computed Style Evidence | Stuck `opacity: 0` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **System** (default) | `no-preference` | `system` | `false` | `.nv-glow-drift` (`10s`, transform active), `.nv-ambient-grid` (`28s`), `.nv-page-enter` (`0.42s`), `.nv-output-reveal` (`0.48s`) | `0` |
| **System** | `reduce` | `system` | `true` | Non-essential keyframe motion suppressed automatically under OS preference | `0` |
| **Full Motion** | `reduce` (OS active) | `full` | `false` | Persisted across `/app/settings -> /`; `.nv-glow-drift` (`10s`), `.nv-ambient-grid` (`28s`), `.nv-hero-enter` (`0.52s`), `.nv-output-reveal` (`0.48s`) active | `0` |
| **Reduced Motion** | `no-preference` | `reduced` | `true` | `.nv-swap-enter` suppressed (`animationName: "none"`, `animationDuration: "1e-05s"`, `opacity: "1"`); live sanitization & output remain functional | `0` |
