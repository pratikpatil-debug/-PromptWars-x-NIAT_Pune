# NULVYRA — Repeatable Demo Reset & Fallback Procedure

## 1. Live Repeatability Reset (Between Showcase Runs)
To repeat the demonstration cleanly without restarting the dev/preview server:
1. **Quick Clear inside Workspace (`/app/sanitize`):**
   - Click **Clear Text** inside the Raw Text editor (or **Reset Document** inside Document Processing) to flush active input text, parsed document tables, detected entities, and sanitization outputs from React memory.
2. **Complete Tab Memory Wipe (`/app/settings` or Header):**
   - Navigate to **Settings** (`/app/settings`) -> **Privacy Preferences** -> click **Clear Session**.
   - This clears all in-memory activity logs, operation metrics, drafts, and counters across all routes.
3. **Browser Hard Reload (`Ctrl+Shift+R` / `F5`):**
   - Because NULVYRA defaults to ephemeral React memory (with `localStorage.length === 0` by default), reloading the tab completely guarantees a clean slate in `< 1 second`.
4. *(If Activity Opt-In Retention was toggled on during a demonstration)*:
   - Visit `/app/activity` and click **Clear All Metadata** or toggle off local retention so `window.localStorage` returns to `0` keys.

---

## 2. Live Demo Fallback Options (Zero Recovery Stumbles)
- **Clipboard / Paste Issue:** Click the built-in **Sample Text** button directly inside the `/app/sanitize` toolbar — this populates NULVYRA's built-in `SYNTHETIC_MULTI_PII_SAMPLE` immediately with zero external file access needed.
- **File Dialog Delay / OS Picker Freeze:** Switch to **Document Processing (.TXT / .CSV)** and click the built-in **Load Sample TXT** or **Load Sample CSV** button to showcase full local document scanning, integrity checks, and export without touching the OS file picker.
- **CSV / DevTools Recovery:** If Chromium DevTools **Network** tab isn't open prior to clicking Scan/Sanitize, press `F12` -> **Network** -> click **Fetch/XHR** filter and trigger **Sanitize Text** again to show `0` network requests live.
