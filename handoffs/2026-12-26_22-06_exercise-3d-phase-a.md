# Handoff — 3D Exercise Form Guide (Phase A Spike & Step 1)

- **Date & Time (Local):** `2026-12-26 22:06:11 -05:00 (EST)`
- **Date & Time (UTC):** `2026-12-27 03:06:11 UTC`
- **Branch:** `feature/3d-exercise-player` (branched from `preview_b` @ `85dc681`)
- **Master Universal Plan & Run-On List:** [`handoffs/EXERCISE_3D_MASTER_HANDOFF.md`](./EXERCISE_3D_MASTER_HANDOFF.md) *(read this for full What/Why rationale, self-recheck findings, Side Quests `SQ-1`/`SQ-2`, and Phases 1–5 checklist `R-01`..`R-32`)*
- **Live Running Tracker:** [`docs/project/EXERCISE_3D.md`](../docs/project/EXERCISE_3D.md)
- **Status:** Phase A + Step 1 **DONE & COMMITTED (`f4d88a6`)**; Universal Plan **FINALIZED (`2026-12-26 22:24 EST`)**

---

## 1. Context & Product/Legal Assessment Summary

- **Evaluated repo:** `https://github.com/cihataykas/talktofit-3d-exercises` pinned at commit `f28f0b3bc43bdb826dd366a48aceba1b00261d20`.
- **Licensing verdict:**
  - **MIT Licence** across player code, 680 procedural motions, and male/female rigs/skins (`Copyright (c) 2026 Mustafa Cihat Aykaş`), plus **MIT Licence** on gym machine meshes (`Copyright (c) 2026 devteamdrew` from `gym3d`).
  - **Commercial / paid-app / Pro-subscription safe** as long as both MIT copyright notices travel with the app and the excluded "TalktoFit" name/logo are never used.
- **Architectural choice:**
  - Use the lightweight TypeScript/Three.js web player across Web, PWA, iOS (Capacitor), and Android (Capacitor) rather than maintaining separate Swift/Compose native players.
  - Never mount WebGL on library grid cards (browser context limits); mount **one** lazy-loaded player inside `ExerciseLibraryDetailModal` only when the user taps the `3D` tab.
  - Keep the 295 MB `data/` directory out of Git, `public/`, and PWA install pre-cache; serve from a local CORS server in dev and a versioned CDN bucket (Cloudflare R2 recommended) in Phase B.

---

## 2. Exact Changes Made in This Session

### Dependencies & Configuration
- `package.json` & `package-lock.json`:
  - Added `three` (`^0.188.0`) and `@types/three` (`^0.188.0`).
  - Added `"serve:3d-data": "node scripts/serve-3d-dev.mjs"` for one-command local & Wi-Fi LAN asset serving.
- `.env.example`:
  - Documented `VITE_FEATURE_3D_EXERCISES=false` and `VITE_EXERCISE_3D_BASE_URL=`.
- `src/lib/featureFlags.ts` & `src/lib/featureFlags.test.ts`:
  - Added `'exercise3d'` flag, `getExercise3DBaseUrl()` (requires `https:` in production; allows `http:` on loopback hosts and—during `import.meta.env.DEV`—RFC-1918 private LAN hosts like `192.168.x.x` / `10.x.x.x` for real-phone Wi-Fi testing), and `isExercise3DEnabled()`.

### Vendored 3D Player (`src/features/exercise-3d/vendor/`)
- `vendor/player/{index,asset,skin,paint}.ts`: Byte-for-byte copy of upstream `web/src/player` at `f28f0b3bc43bdb826dd366a48aceba1b00261d20` (passes strict TypeScript and ESLint with 0 edits).
- `vendor/LICENSE.md`: Pinned source commit SHA and full MIT licence texts for both Mustafa Cihat Aykaş and `devteamdrew/gym3d`.

### Feature Module (`src/features/exercise-3d/`) & Scripts
- `motionCatalog.ts`: Zod validation (`MotionExerciseSchema`), defensive `parseMotionCatalog()` (drops malformed entries, never throws), and cached `loadMotionCatalog()` with failure eviction.
- `motionMap.ts`: 119 hand-reviewed mappings across 84 unique 3D clips covering staple WGER IDs (`wger:615` Squats, `wger:73` Bench Press, `wger:184` Deadlifts, `wger:507`/`1700` RDL, `wger:566` OHP, `wger:1551` Push-Up, `wger:475` Pull-ups, `wger:294` Hip Thrust, etc.) plus legacy/bundled slugs.
- `scripts/suggest-3d-motion-map.mjs`: Candidate matcher against `public/exercise-data/wger-snapshot.*.json` for manual review.
- `scripts/serve-3d-dev.mjs`: Local + LAN (`0.0.0.0`) CORS static server for `/tmp/talktofit-3d-exercises/data`.
- `muscles.ts`, `webgl.ts`, `bodyPrefs.ts`, `useExercise3D.ts`, and `index.ts` (intentionally omits `Exercise3DViewer` so `three` stays out of eager bundles).
- `components/Exercise3DViewer.tsx`: React WebGL wrapper with `dispose()` cleanup, `IntersectionObserver` + `visibilitychange` auto-pause, live `--primary` HSL theme color sync, Play/Pause, `0.5×`/`1×` speed, persisted `Female`/`Male` toggle, muscle isolation chips, and `Mistake` vs `Correct form` camera/pose comparison.

### Modal Wiring & Localization
- `src/features/exercise-library/components/ExerciseLibraryDetailModal.tsx`: Shows contextual segmented tabs (`Image` or `Muscle map` vs `3D`) when `useExercise3D` resolves `ready`, lazy-loads `Exercise3DViewer` via `React.lazy` + `Suspense`, and falls back to static media on any load failure.
- `src/locales/{en,es,de,pt}.json`: Added 15 `exerciseGuide.*` keys across all 4 supported locales.

### Working-Tree Files Intentionally Left Untracked
- `AGENTS.codex.md`: Lincoln's local Codex-specific `AGENTS.md` (renamed before branch checkout so `preview_b`'s tracked `AGENTS.md` did not overwrite it). **Do not delete or commit without Lincoln's direction.**
- `apps/`: Untracked Xcode directory present prior to this session.

---

## 3. Verification Evidence

- **Lint (`npm run lint`):** `0 errors` (0 warnings in touched files; 4 pre-existing warnings elsewhere).
- **Typecheck (`npm run typecheck`):** Passed (`tsconfig.app.json` + `api/tsconfig.json`).
- **Tests (`npm run test:run`):** `247 / 247` test files passed (`1,910` tests), including `motionCatalog`, `motionMap` (checked against `fixtures/pinnedMotionCatalogIds.json`), `useExercise3D`, `Exercise3DViewer`, `ExerciseLibraryDetailModal`, `localeParity`, and `coachWording`.
- **Production Build & Bundle (`npm run build` + `npm run bundle:report`):**
  - `Exercise3DViewer-*.js` emitted as its own async lazy chunk (`150.10 KB gzip`).
  - Initial bundle completely unchanged (`5 files`, `444.7 KB gzip`).
- **Live Chrome WebGL Check:** Verified Bench Press (all muscles + "Elbows flare out" mistake red/green comparison on `1280×900`) and Squats (Male body model + Quads isolation on `390×844` phone drawer).

---

## 4. Quota & Usage Snapshot

- **Baseline before Step 1 (`2026-12-26 22:03 EST`):** 5-hour window **46% used / 54% left** · Weekly **35% used / 65% left**
- **Estimated after Step 1 (`2026-12-26 22:08 EST`):** 5-hour window **~50%–52% used / ~48%–50% left** · Weekly **~36% used / ~64% left**

---

## 5. Exact Instructions for Next Agent / Next Session

1. Read [`docs/project/EXERCISE_3D.md`](../docs/project/EXERCISE_3D.md) first and update its **Quota & Usage Ledger** before and after each step.
2. **How to test locally or on a phone over Wi-Fi right now:**
   ```bash
   # Ensure dataset is cloned in /tmp
   test -d /tmp/talktofit-3d-exercises/data || \
     git clone --depth 1 https://github.com/cihataykas/talktofit-3d-exercises /tmp/talktofit-3d-exercises

   # Terminal 1: start CORS asset server (prints localhost + LAN URL)
   npm run serve:3d-data

   # Terminal 2: run FitWizard with 3D enabled (use LAN URL if testing from iPhone/Android on Wi-Fi)
   VITE_FEATURE_3D_EXERCISES=true VITE_EXERCISE_3D_BASE_URL=http://localhost:8090 npm run dev
   ```
3. **Next queued work (Step 2 / Phase B1):**
   - Mirror pinned data (`v2-f28f0b3`) to Cloudflare R2 (or Lincoln's chosen host) via `scripts/sync-3d-exercises.mjs`.
   - Allowlist the CDN origin in `vercel.json` CSP (`connect-src` + `img-src`) and document in `docs/SECURITY.md`.
   - Add capped Workbox `CacheFirst` runtime caching (~60 clips / 30 days) in `vite.config.ts`.
   - Add MIT attributions (`Mustafa Cihat Aykaş` + `devteamdrew/gym3d`) on `/legal` (`src/pages/Legal.tsx` + 4 locales) and update `docs/store/DATA_INVENTORY.md`.
