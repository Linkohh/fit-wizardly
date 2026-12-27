# 3D Exercise Form Guide (`feature/3d-exercise-player`) | Live Running Log & Handoff

> **Keep this file updated on start, completion, or interruption of every step.**
> Any agent (Gemini, Claude, Codex) picking up this branch should read this file first—it contains the full state, decisions, file inventory, test status, and ordered next steps.

---

## Quick Resume Snapshot

- **Last updated:** `2026-12-27T03:07:00Z` (`2026-12-26 22:07 EST`)
- **Active branch:** `feature/3d-exercise-player` (branched from `preview_b` @ `85dc681`)
- **Latest handoff snapshot:** [`handoffs/2026-12-26_22-06_exercise-3d-phase-a.md`](../../handoffs/2026-12-26_22-06_exercise-3d-phase-a.md)
- **Current status:** **Phase A + Step 1 COMPLETE & COMMITTED** (ready for Lincoln's real-device test or Step 2 / Phase B1)
- **Feature flag:** `VITE_FEATURE_3D_EXERCISES` (default `false`) + `VITE_EXERCISE_3D_BASE_URL` (requires `https:` outside `localhost` / `127.0.0.1`)
- **Upstream source:** `https://github.com/cihataykas/talktofit-3d-exercises` pinned at commit `f28f0b3bc43bdb826dd366a48aceba1b00261d20`
  - Local clone currently cached at `/tmp/talktofit-3d-exercises` (295 MB `data/` folder). If `/tmp` was cleared after a reboot, re-clone with:
    `git clone --depth 1 https://github.com/cihataykas/talktofit-3d-exercises /tmp/talktofit-3d-exercises`
- **Untracked local files to DO NOT COMMIT / DO NOT OVERWRITE:**
  - `AGENTS.codex.md` — Lincoln's local Codex-adapted `AGENTS.md` (renamed from untracked `AGENTS.md` before switching to `feature/3d-exercise-player` so `preview_b`'s tracked `AGENTS.md` wouldn't overwrite it).
  - `apps/` — untracked Xcode project directory carried over from working tree.

---

## Quota & Usage Ledger (Lincoln's Guardrail)

> **Rule for all agents:** Update this table at the start and completion of each step. Warn Lincoln **before** starting any step if projected 5-hour usage will reach **>= 92–98% used** (<= 2–8% remaining). Note that agents cannot query the billing API directly; numbers are tracked from Lincoln's reported meter readings plus turn/context burn estimates. Recommend `/compact` before large steps when conversation history is long.

| Timestamp (UTC) | Event | 5-hr Used / Remaining | Weekly Used / Remaining | Notes |
|---|---|---|---|---|
| `2026-12-27T03:03Z` | Baseline reported by Lincoln after Phase A completion | **46% used / 54% left** | **35% used / 65% left** | Phase A code, 1,910 unit tests, prod build, and Chrome WebGL verification complete |
| `2026-12-27T03:07Z` | **Step 1 COMPLETED:** LAN dev server, timestamped handoff, Phase A commit | **~50–51% used / ~49–50% left** *(est.)* | **~36% used / ~64% left** *(est.)* | Added `npm run serve:3d-data`, LAN dev URL allowance, `handoffs/2026-12-26_22-06_exercise-3d-phase-a.md`, and clean commit |
| *(Pending)* | **Step 2:** Phase B1 — R2/CDN sync script, CSP, PWA cache, `/legal` MIT notices | *Est. +14–18% after `/compact`, or +22–30% uncompacted (-> ~66–82% used)* | *Est. +3–5% (-> ~39–41% used)* | Safe in current window (run `/compact` first recommended) |
| *(Pending)* | **Step 3:** Phase B2/C — Expand map (~200+ lifts), ES mistake labels, Workout Logger "3D Form" button | *Est. +25–35% (-> ~95–115% used)* | *Est. +6–8% (-> ~45–49% used)* | **STOP / SPLIT GATE:** Will hit 98% 5-hr limit if run right after Step 2 without a 5-hr reset |

---

## Completed Work Log

### Phase A — Flagged, Lazy-Loaded 3D Spike (`2026-12-27`)
- [x] **Branch setup:** Created and switched to `feature/3d-exercise-player` from `preview_b` (`85dc681`); preserved untracked Codex `AGENTS.md` as `AGENTS.codex.md`.
- [x] **Dependencies & flags:**
  - Added `three` (`^0.188.0`) and `@types/three` (`^0.188.0`) to `package.json`.
  - Updated `.env.example`, `src/lib/featureFlags.ts`, and `src/lib/featureFlags.test.ts` with `'exercise3d'`, `getExercise3DBaseUrl()`, and `isExercise3DEnabled()`.
- [x] **Vendored MIT player (byte-identical to upstream `web/src/player` @ `f28f0b3`):**
  - `src/features/exercise-3d/vendor/player/{index,asset,skin,paint}.ts`
  - `src/features/exercise-3d/vendor/LICENSE.md` (both Mustafa Cihat Aykaş MIT + `devteamdrew/gym3d` MIT notices; TalktoFit name/logo excluded and unused).
- [x] **Catalog, mapping & availability layer (`src/features/exercise-3d/`):**
  - `motionCatalog.ts`: Zod schema (`MotionExerciseSchema`), defensive `parseMotionCatalog()`, cached `loadMotionCatalog()` with failure eviction.
  - `motionMap.ts`: 119 hand-approved mappings across 84 unique 3D clips (WGER IDs + legacy/bundled slugs).
  - `scripts/suggest-3d-motion-map.mjs`: CLI candidate generator for human review (never auto-writes).
  - `muscles.ts`, `webgl.ts`, `bodyPrefs.ts` (Zod-validated `localStorage` preference `'fitwizard.exercise3d.prefs.v1'`), `useExercise3D.ts`, and `index.ts` (deliberately excludes `Exercise3DViewer` so `three` is never pulled into eager imports).
- [x] **3D Viewer & Detail Modal integration:**
  - `src/features/exercise-3d/components/Exercise3DViewer.tsx`: React wrapper around `ExercisePlayer` with `dispose()` cleanup, `IntersectionObserver` + `visibilitychange` auto-pause, live `--primary` HSL theme color sync, Play/Pause, `0.5×`/`1×` speed, `Female`/`Male` toggle, muscle isolation chips, and `Mistake` vs `Correct form` camera/pose comparison.
  - `src/features/exercise-library/components/ExerciseLibraryDetailModal.tsx`: Contextual segmented control (`Image` or `Muscle map` vs `3D`) shown only when `useExercise3D` is `ready`; loads `Exercise3DViewer` via `React.lazy` + `Suspense` only on user click; falls back automatically on load failure.
  - `src/locales/{en,es,de,pt}.json`: Added 15 localized `exerciseGuide.*` keys across all 4 locales (0 locale parity gaps, 0 coach/premium wording violations).
- [x] **Quality gates & verification evidence:**
  - `npm run lint`: **0 errors** (0 warnings in touched files; 4 pre-existing warnings in unrelated files).
  - `npm run typecheck`: **Passed** (`tsconfig.app.json` + `api/tsconfig.json`).
  - `npm run test:run`: **247 / 247 test files passed (1,910 tests)**, including new suites:
    - `src/features/exercise-3d/__tests__/motionCatalog.test.ts`
    - `src/features/exercise-3d/__tests__/motionMap.test.ts` (verified against `fixtures/pinnedMotionCatalogIds.json`, all 680 upstream IDs)
    - `src/features/exercise-3d/__tests__/useExercise3D.test.ts`
    - `src/features/exercise-3d/__tests__/Exercise3DViewer.test.tsx`
    - `src/features/exercise-library/components/__tests__/ExerciseLibraryDetailModal.test.tsx`
  - `npm run build` & `npm run bundle:report`: **Passed**. `Exercise3DViewer-*.js` is isolated in its own async chunk (**150.10 KB gzip**); initial bundle unchanged at 5 files / 444.7 KB gzip.
  - **Chrome WebGL verification:** Verified live 3D rendering on desktop (`1280×900`, Bench Press muscles + "Elbows flare out" mistake/correct toggle) and phone (`390×844`, Squats + Male model + Quads isolation).

---

## Ordered Next Steps (For Current or Next Agent)

### Step 1 — Commit Phase A & Add Local/LAN Device Test Helper (`DONE 2026-12-26 22:07 EST`)
- [x] Added `scripts/serve-3d-dev.mjs` (`npm run serve:3d-data`) supporting `0.0.0.0` LAN binding + CORS and updated `getExercise3DBaseUrl()` to permit private LAN `http://` hosts during `import.meta.env.DEV` so an iPhone/Android on Wi-Fi can load clips.
- [x] Created timestamped handoff [`handoffs/2026-12-26_22-06_exercise-3d-phase-a.md`](../../handoffs/2026-12-26_22-06_exercise-3d-phase-a.md) and staged/committed Phase A cleanly on `feature/3d-exercise-player` (excluding `AGENTS.codex.md` and `apps/`).
- [ ] **Decision gate for Lincoln:** Test on real iPhone + mid-range Android (frame rate, thermal/battery over ~2 minutes, visual feel).

### Step 2 — Phase B1: Production Asset Hosting, CSP, Offline Cache & Legal Attribution
- [ ] **Prerequisite decision from Lincoln:** Confirm production bucket host (Recommended default: **Cloudflare R2** public custom domain with immutable path `/exercise-3d/v2-f28f0b3`).
- [ ] Add `scripts/sync-3d-exercises.mjs` to verify hashes and upload `catalog.json`, `clips/`, `rigs/`, `skins/`, and `equipment/` to the bucket.
- [ ] Update `vercel.json` `Content-Security-Policy` (`connect-src` for `.json`/`.bin` fetches and `img-src` for `skins/*.jpg` textures) and document in `docs/SECURITY.md`.
- [ ] Add a Workbox `runtimeCaching` `CacheFirst` rule in `vite.config.ts` for the 3D asset origin/path capped at ~60 entries / 30 days so viewed exercises work offline without bloating install pre-cache.
- [ ] Add required MIT attributions (`Mustafa Cihat Aykaş` + `devteamdrew/gym3d`) to `src/pages/Legal.tsx` (and `en`, `es`, `de`, `pt` locales) and add the 3D CDN host to `docs/store/DATA_INVENTORY.md` (receives IP address on 3D load).

### Step 3 — Phase B2 & C: Catalog Coverage, Mistake Translations & Workout Logger Integration
- [ ] Use `node scripts/suggest-3d-motion-map.mjs` to review and expand `EXERCISE_3D_MOTION_MAP` from 119 entries to ~250+ verified exercises.
- [ ] Extract recurring mistake labels (`knees`, `heels`, `back`, `flare`, `half`, `tempo`, etc.) into i18n keys with full English + Spanish translations (and `de`/`pt` parity).
- [ ] Add an optional "3D Form" trigger in the active Workout Logger (`src/components/logging/`) reusing `LazyExercise3DViewer` + Playwright smoke coverage.

---

## Local How-To (Copy-Paste)

```bash
# 1. Ensure upstream data exists locally
test -d /tmp/talktofit-3d-exercises/data || \
  git clone --depth 1 https://github.com/cihataykas/talktofit-3d-exercises /tmp/talktofit-3d-exercises

# 2. Serve 3D assets with CORS on port 8090
npx serve --cors -l 8090 /tmp/talktofit-3d-exercises/data

# 3. Start FitWizard with the 3D feature enabled
VITE_FEATURE_3D_EXERCISES=true VITE_EXERCISE_3D_BASE_URL=http://localhost:8090 npm run dev
```
