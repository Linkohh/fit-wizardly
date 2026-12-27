# 3D Exercise Form Guide (`feature/3d-exercise-player`) | Project Index Mirror

- **Last updated:** `2026-12-27T18:20:00Z` (`2026-12-27 13:20 EST`)
- **Active branch:** `feature/3d-exercise-player` (branched from `preview_b` @ `85dc681`)
- **PRIMARY MASTER BLUEPRINT & RUN-ON LIST:** **[`handoffs/EXERCISE_3D_MASTER_HANDOFF.md`](../../handoffs/EXERCISE_3D_MASTER_HANDOFF.md)**
- **Phase A session snapshot:** [`handoffs/2026-12-26_22-06_exercise-3d-phase-a.md`](../../handoffs/2026-12-26_22-06_exercise-3d-phase-a.md)
- **Current status:** **Stages 1, 2 & 3 (`R-01`..`R-16`) COMPLETED & COMMITTED · Ready for Stage 4 (`R-17`) or remaining parallel Wave 2 lanes**.

---

## Summary of Locked `/grill-me` Decisions (Full Spec in `handoffs/EXERCISE_3D_MASTER_HANDOFF.md`)

1. **$0.00 Hosting (No Credit Card):** Pruned mapped asset export (`50.2 MB raw / 29.95 MB gzip` for 84 clips; `~55 MB gzip` at 250 clips) hosted in a companion `fitwizard-3d-assets` repo on **Cloudflare Pages Free** (or **GitHub Pages**) with `Access-Control-Allow-Origin: *` and `Cache-Control: public, max-age=31536000, immutable`. Zero binary bloat in `fit-wizardly` or iOS/Android app bundles.
2. **Native iOS + Android + Web Offline Caching:** Immutable HTTP `Cache-Control` (used by iOS `WKWebView` `NSURLCache`, where Service Workers don't run on `capacitor://localhost`) + Workbox `CacheFirst` (`exercise-3d-assets`, 80 entries / 30 days) for Web/PWA and Android.
3. **Phone Drawer Touch Fix:** `data-vaul-no-drag` on the 3D `<canvas>` wrapper and frame scrubber so vertical touch-orbiting never pulls `vaul` phone drawers closed.
4. **Universal Surfaces (`/exercises`, `/plan`, `/workout`):** Top-level `"3D Form"` pill + clickable `"Avoid: <mistake>"` chips placed **outside** `ExerciseSetup`'s `<details>` in both `WorkoutDayCard.tsx` and `WorkoutLogger.tsx`, opening a single-instance `Exercise3DSheet`.
5. **Coexistence & Zero Pre-Click Traffic:** Static `pinnedMotionManifest.json` (0 network calls before tapping `3D`), keeping `Image / Muscle map` | `3D` side-by-side with existing `Load demo` real-person videos (219 exercises).
6. **Pure UI Body Toggle:** Defaults to `Female`, persisted locally in `fitwizard.exercise3d.prefs.v1` + Settings toggle, kept 100% separate from synced Nutrition health profile data.
7. **Sequential Rollout Order:**
   - [x] **Stage 1 (`R-05`..`R-07`, DONE):** Side Quest 1 — DeepL watermark scrubber + 0 ESLint warnings across repo (`4702f63`).
   - [x] **Stage 2 (`R-08`..`R-13`, DONE):** Phase 1 — Static manifest (0 pre-click fetches), SW precache -540 KiB, `data-vaul-no-drag`, reduced-motion/scrubber/`webglcontextlost`, `Details` MIT credits (`36f8d71`).
   - [x] **Stage 3 (`R-14`..`R-16`, DONE):** Side Quest 2 — O(1) `3D` card badge, `only3D` (`3D guides`) quick-filter chip, interactive *Muscles worked* badges.
   - [ ] **Stage 4 (`R-17`..`R-21`, NEXT · +18–24% 5-hr):** Phase 2 — `equipmentRules` `movementId` mapping + `Exercise3DSheet` in `/plan` & `/workout`.
   - **Stage 5 (`R-22`..`R-25`, +18–25% 5-hr):** Phase 3 — 250+ verified lifts + 4-locale muscle/mistake translations + Settings body selector.
   - **Stage 6 (`R-26`..`R-31`, +15–20% 5-hr):** Phase 4 — `export:3d-assets` pruned bundle, CSP, Workbox `CacheFirst`, `/legal` + `DATA_INVENTORY.md`.
   - **Stage 7 (`R-32`..`R-35`, +12–16% 5-hr):** Phase 5 — Playwright E2E, `preview_b` beta rollout first, physical iPhone + Android gate before `main`/stores.
