# Finalized Master Handoff, Universal Implementation Plan & Run-On List — 3D Exercise Demonstrations

- **Finalized Date & Time (Local):** `2026-12-26 22:36:00 -05:00 (EST)`
- **Finalized Date & Time (UTC):** `2026-12-27 03:36:00 UTC`
- **Active Branch:** `feature/3d-exercise-player` (branched from `preview_b` @ `85dc681`)
- **Phase A Code Commit:** `f4d88a6` (`Add flagged 3D exercise player spike`)
- **Stage 1 Code Commit:** `4702f63` (`Scrub DeepL watermarks and clear ESLint warnings`)
- **Stage 2 Code Commit:** `36f8d71` (`Harden 3D exercise viewer and offline manifest`)
- **Companion Files:**
  - Phase A session snapshot: [`handoffs/2026-12-26_22-06_exercise-3d-phase-a.md`](./2026-12-26_22-06_exercise-3d-phase-a.md)
  - Project index mirror: [`docs/project/EXERCISE_3D.md`](../docs/project/EXERCISE_3D.md)
- **Current State:** **Stages 1–6 and `R-32` complete and audited (Section 0). No further implementation plan is needed; what remains is the rollout checklist in Section 0.3.**

---

## 0. Final pre-rollout audit (2026-12-27)

Read this first. Sections 1–4.5 are kept as the original plan and history; where they differ from this section, this one is current.

### 0.1 Locked decisions, checked against the build

| # | Result | Evidence |
|---|---|---|
| D1 $0 hosting | Met | Cloudflare Pages; 1,150 files matched by SHA-256 |
| D2 Offline caching and CORS | Met for online use; **offline replay not yet tested** | Headers verified; web cache filled in a production build; iOS app loaded files from the live host |
| D3 Drawer touch | Met | iPhone simulator: dragging the model rotates it, the drawer stays open |
| D4 Plan and logger placement | Met | Browser tests in Chromium and WebKit |
| D5 3-tier clip lookup | Met | Unit tests; 437 mappings, 264 clips |
| D6 Video demo alongside, no requests before tap | Met | Browser test counts requests; plan/logger show the notice first |
| D7 Body preference | Met | Female default, Profile setting, separate from nutrition data |
| D8 Beta before production | Held | Flag off everywhere unless the variables are set |

### 0.2 Devices and layouts

| Target | Tested how | Result |
|---|---|---|
| Web, desktop and phone | 20 browser tests; 10 window sizes from 344px to 1440px | Pass |
| iPhone | iOS 26.5 simulator, native build | Library guide loads, rotates, lists mistakes. Plan/logger sheet checked on web only |
| iPad | iOS 26.4 simulator, native build, windowed | Library guide works; first load took more than 8 s on the simulator |
| Foldables | Window resize only (no foldable simulator installed) | Unfolding keeps the open guide and selection |
| Android | **Not tested** (no Android SDK or emulator on this Mac) | Covered by `R-34` |
| iOS 27 | **Not tested** (runtime installed, no devices) | |

Fixed during the audit: unfold/rotate reset the guide (sheet and library modal); 3D view only 164px tall on a landscape phone; 8px frame slider; phone sheet had no close button; close button and title styling now match the library modal; the guide and exercise detail window were dark in light mode and now follow the theme (video players and the muscle-map art stay dark); **CI Android builds did not receive the 3D variables**.

**Credits moved (Lincoln, 2026-12-27; replaces the placement in `R-12` and `R-18`):** no source or license text shows in the exercise detail window or the 3D sheet. It all lives at **`/legal/credits`** (linked from the Legal page): 3D model licences, demo video licences, and per-exercise source, authors, license, photo and video credits. Demo privacy notices stay for screen readers only; the 3D tab in the library now uses the same one-time download notice as `/plan` and `/workout`. Include the placement in the legal review.

### 0.3 Rollout checklist

- [ ] Push `feature/3d-exercise-player`; merge into `preview_b` (merged cleanly on 2026-12-27; re-run `npm run test:run` after merging, `preview_b` had 5 newer commits).
- [ ] Vercel, **Preview** environment for `preview_b` only: `VITE_FEATURE_3D_EXERCISES=true`, `VITE_EXERCISE_3D_BASE_URL=https://fitwizard-3d-assets.pages.dev/v2-f28f0b3`.
- [ ] GitHub repository variables for the Android preview APK: `ANDROID_PREVIEW_FEATURE_3D_EXERCISES`, `ANDROID_PREVIEW_EXERCISE_3D_BASE_URL`.
- [ ] Native iOS builds read the same two `VITE_` variables at build time (`npm run build` then `npx cap sync ios`); without them the app has no 3D.
- [ ] `R-34` on a real iPhone, Android phone and iPad: playback smoothness, touch rotate, heat over 2 minutes, first load on cellular, **airplane-mode replay**, TalkBack/VoiceOver.
- [ ] Legal text review, and a native speaker pass over the es/de/pt cues.
- [ ] `R-35` release notes, then production variables (`VITE_FEATURE_3D_EXERCISES`, `VITE_EXERCISE_3D_BASE_URL`).

### 0.4 Known, not blocking

- The 3D browser tests are not in CI (`npm run test:playwright:3d`, needs network).
- The shared dialog's screen-reader "Close" label is English in every language.
- The library detail drawer covers the iOS status bar (icons hard to see). Not caused by 3D.
- `ios/.../Package.resolved` pins `capacitor-swift-pm` 8.0.2 while a fresh build resolves 8.6.3. Not caused by 3D; left unchanged.

---

## 1. Multi-Agent Protocol & Quota Guardrail

1. **Single Source of Truth:** Any agent (Gemini/Antigravity, Claude, Codex) resuming `feature/3d-exercise-player` MUST read this file first and execute stages sequentially from the first unchecked `[ ]` item in **Section 5**.
2. **Checkpoint Discipline:** Update the checkboxes in **Section 5** and the **Quota & Session Ledger** below at the **start** and **end** of every stage (before running long builds/tests) so an unexpected quota cutoff loses nothing.
3. **98% Usage Stop Rule:** Stop and warn Lincoln **before** starting any stage projected to push his 5-hour quota meter into the **92%–98% used zone** (`<= 2%–8%` remaining). Recommend `/compact` (or starting a fresh chat pointed at this file) before Stages 4, 5, or 6 to avoid re-sending long conversation history.
4. **Untracked Local Files (DO NOT OVERWRITE OR COMMIT):**
   - `AGENTS.codex.md` — Lincoln's local Codex-adapted `AGENTS.md` (set aside before branch checkout so `preview_b`'s tracked `AGENTS.md` wouldn't overwrite it).
   - `apps/` — untracked local Xcode project directory.

### Quota & Session Ledger

| Timestamp | Event | 5-hr Used / Left | Weekly Used / Left | Notes |
|---|---|---|---|---|
| `2026-12-26 22:03 EST` | Baseline reported by Lincoln after Phase A build | **46% / 54%** | **35% / 65%** | Phase A code, 1,910 tests, prod build, Chrome WebGL screenshots done |
| `2026-12-26 22:08 EST` | Step 1 committed (`f4d88a6`): LAN dev server + initial handoff | **~51% / ~49%** *(est.)* | **~36% / ~64%** *(est.)* | Added `npm run serve:3d-data` + DEV private-LAN IP allowance |
| `2026-12-26 22:24 EST` | Initial app audit, self-recheck & Side Quests drafted | **~58% / ~42%** *(est.)* | **~38% / ~62%** *(est.)* | Drafted master handoff |
| `2026-12-26 22:36 EST` | **`/grill-me` Finalization Complete** (all 8 design & codebase consistency decisions locked) | **~63–64% / ~36–37%** *(est.)* | **~39% / ~61%** *(est.)* | Zero open ambiguities remaining; ready to execute Stage 1 next |
| `2026-12-27 08:22 EST` | **Started Stage 1 & Stage 2 run** (new 5-hr window) | **~2% / ~98%** *(new 5-hr window est.)* | **~39% / ~61%** *(est.)* | Executing `R-05`..`R-13` sequentially with live checklist updates |
| `2026-12-27 08:24 EST` | **Stage 1 COMPLETED** (`4702f63`, `R-05`..`R-07`) | **~6% / ~94%** *(est.)* | **~40% / ~60%** *(est.)* | DeepL watermark scrubbed; repo-wide `npm run lint` now `0 errors, 0 warnings` |
| `2026-12-27 08:30 EST` | **Stage 2 COMPLETED** (`36f8d71`, `R-08`..`R-13`) | **~16–18% / ~82–84%** *(est.)* | **~42% / ~58%** *(est.)* | Static `pinnedMotionManifest.json` (0 pre-click fetches), SW precache -540 KiB, `data-vaul-no-drag`, reduced-motion/scrubber/context-loss, `Details` MIT credits |
| `2026-12-27 13:20 EST` | **Stage 3 COMPLETED** (`R-14`..`R-16`) | **~6–8% / ~92–94%** *(new 5-hr window est.)* | **~43–44% / ~56–57%** *(est.)* | O(1) `3D` card badge, `only3D` (`3D guides`) quick-filter chip, interactive *Muscles worked* badges jumping into 3D muscle isolation |
| `2026-12-27` | **Stage 4 COMPLETED** (`R-17`..`R-21`) | not measured | not measured | `Exercise3DSheet` on `/plan` & `/workout`; lint, typecheck, full tests, build clean; checked in the browser at desktop and 375px |
| `2026-12-27` | **Stage 5 COMPLETED** (`R-22`..`R-25`) | ~3% at start of stage | ~2% at start | Catalog expansion, 4-locale muscle/mistake names, body-model setting; lint, typecheck, 1,978 tests, build clean |
| `2026-12-27` | **Stage 6 partly complete** (`R-26`, `R-28`..`R-30`) | not measured | not measured | Export script, offline caching, legal text, data inventory; `R-27`/`R-31` wait for the asset host |
| `2026-12-27` | **Stage 6 COMPLETED** (`R-27`, `R-31`) | not measured | not measured | Assets uploaded and verified, CSP updated, tested against the live host |

---

## 2. Locked Product & Architecture Decisions (Resolved via `/grill-me`)

Every decision below was explicitly reviewed and locked with Lincoln or proven directly from the codebase:

| # | Decision Area | Locked Choice | Why / Inconsistency Prevented |
|---|---|---|---|
| **D1** | **$0.00 Production Asset Hosting (Zero Credit Card)** | Export **only the pruned mapped subset** (measured at **50.20 MB raw / 29.95 MB gzip** for 84 clips + referenced rigs/skins/machines; ~95 MB raw / ~55 MB gzip at 250 clips — instead of 295 MB) into a companion public GitHub repo (`fitwizard-3d-assets`) deployed on **Cloudflare Pages Free** (`$0.00`, no credit card required, unlimited bandwidth, custom `_headers`), with **GitHub Pages** on that same repo as an instant zero-signup fallback. | Keeps `fit-wizardly` Git history and Capacitor iOS/Android `.ipa`/`.apk` downloads completely free of binary bloat while guaranteeing **$0.00 cost** with no metered egress bills. |
| **D2** | **Dual-Layer Offline & Native iOS/Android Caching + CORS** | Companion host `_headers` MUST send `Access-Control-Allow-Origin: *` and `Cache-Control: public, max-age=31536000, immutable` under versioned path `/v2-f28f0b3/...`, paired with Workbox `CacheFirst` (`exercise-3d-assets`, 80 entries / 30 days) in `vite.config.ts`. | `CapacitorHttp` is disabled (`capacitor.config.ts`, roadmap `F-05`), so WebViews require real CORS headers for `fetch` and WebGL `TextureLoader`. Furthermore, Service Workers do **not** run on `capacitor://localhost` in iOS `WKWebView`; immutable `Cache-Control` lets iOS `NSURLCache` cache clips offline natively while Workbox caches them on Web/PWA and Android (`https://localhost`). |
| **D3** | **Phone Bottom-Drawer Touch Conflict (`vaul`)** | Add `data-vaul-no-drag` to the 3D `<canvas>` wrapper and frame scrub slider inside `Exercise3DViewer.tsx`. | On phones, `ExerciseLibraryDetailModal` and `Exercise3DSheet` render inside a `vaul` `<Drawer>`. Without `data-vaul-no-drag`, vertical touch-dragging to orbit the 3D camera or scrub frames pulls the bottom sheet closed instead of rotating the model. |
| **D4** | **Plan View & Active Workout Logger Placement** | Place **both** a top-level `"3D Form"` pill button **and** clickable `"Avoid: <mistake>"` chips directly in `WorkoutDayCard.tsx` (`/plan`) and `WorkoutLogger.tsx` (`/workout/:planId/:dayIndex`)—**outside** `ExerciseSetup.tsx`'s `<details>` dropdown—opening a single-instance `Exercise3DSheet` focused on the selected mistake vs. correct form. | `ExerciseSetup.tsx` returns early when `exercise.needsReview` is `true` (which happens for all WGER swaps outside a 14-item list in `equipmentRules.ts`) and hides content inside a collapsed gear summary. Top-level placement works for **all** WGER, legacy, and custom exercises in 1 tap while mounting at most **1 WebGL canvas** at a time. |
| **D5** | **3-Tier Motion ID Resolution** | `resolveExercise3DMotionId()` checks in order: `exercise.id` → `movementId(exercise)` (canonical movement family from `src/lib/equipmentRules.ts`) → `exercise.slug` / `slugify(exercise.name)`. | Unifies WGER records (`wger:73`), Plan/Logger legacy exercises (`bench_press`, `seated_cable_row`), and `equipmentRules.ts` movement families under one deterministic O(1) lookup. |
| **D6** | **Coexistence with Existing Video Demos & Zero Pre-Click Traffic** | Default `ExerciseLibraryDetailModal` to the static `Overview` tab (`Image` / `Muscle map`), keeping the top segmented toggle (`Image / Muscle map` \| `3D`) **side-by-side** with the existing `Load demo` real-person video flow (219 exercises). Bundle a static ~18 KB `pinnedMotionManifest.json` so `useExercise3D` resolves **100% offline with 0 network requests** before tapping `3D`. | Preserves real-person video demos where available, satisfies `EXERCISE_GUIDANCE.md`'s strict "no remote request before explicit user click" privacy contract, and allows offline 3D replay in basement gyms. |
| **D7** | **Pure UI Body-Model Preference** | Default to `Female`, persist manual `Female`/`Male` toggles locally in `localStorage` (`fitwizard.exercise3d.prefs.v1`), and expose a default selector in Settings—kept **100% separate** from `nutrition_settings.profile.sex`. | Avoids reading or coupling synced health/profile data to a 3D viewer UI toggle, keeping Apple App Privacy and Google Play Data Safety classifications clean. |
| **D8** | **Sequential Ordering & Release Gate** | Fold **Side Quest 1** (`Stage 1`) and **Side Quest 2** (`Stage 3`) directly into the main execution order. Ship `VITE_FEATURE_3D_EXERCISES=true` on **`preview_b` beta first**, and flip it on for `main` / App Store / Google Play only after passing physical iPhone + Android verification (`Stage 7`). | Delivers quick repo/copy wins early, unlocks instant on-phone 3D filtering before device testing, and protects v1 store launch from unverified mobile GPU regressions. |

---

## 3. What Phase A (`f4d88a6`) Already Built & Why

- **Vendored MIT Player (`src/features/exercise-3d/vendor/player/{index,asset,skin,paint}.ts` + `vendor/LICENSE.md`):** Byte-identical copy of `cihataykas/talktofit-3d-exercises` `web/src/player` @ `f28f0b3bc43bdb826dd366a48aceba1b00261d20` (`three` `^0.188.0`), immune to upstream repo resets and compliant with both MIT licences (`Mustafa Cihat Aykaş` and `devteamdrew/gym3d`).
- **Feature Flag & Dev/LAN Server (`src/lib/featureFlags.ts`, `scripts/serve-3d-dev.mjs`):** `isExercise3DEnabled()` + `getExercise3DBaseUrl()` (enforces `https:` in prod; allows loopback + `DEV` RFC-1918 LAN IPs via `npm run serve:3d-data`).
- **Catalog, Mapping & Hook (`src/features/exercise-3d/`):** `motionCatalog.ts` (Zod `safeParse`), `motionMap.ts` (119 entries / 84 clips verified against `pinnedMotionCatalogIds.json`), `scripts/suggest-3d-motion-map.mjs`, `muscles.ts`, `webgl.ts`, `bodyPrefs.ts`, `useExercise3D.ts`, and `index.ts` (omits `Exercise3DViewer` so `three` stays in its own `150.10 KB gzip` async chunk; initial bundle unchanged at `444.7 KB gzip`).
- **Viewer & Detail Modal (`Exercise3DViewer.tsx`, `ExerciseLibraryDetailModal.tsx`, `src/locales/{en,es,de,pt}.json`):** `--primary` HSL theme tinting, `IntersectionObserver` + `visibilitychange` auto-pause, `dispose()` cleanup, Play/Pause, `0.5×`/`1×` speed, `Female`/`Male` toggle, muscle isolation chips, `Mistake` vs `Correct form` camera comparison, 4-locale UI strings, and 247/247 passing test files (`1,910` tests).

---

## 4. Architecture Overview (Target Universal System)

```mermaid
flowchart TD
  subgraph Surfaces["User Surfaces (At Most 1 Active WebGL Canvas)"]
    Cards["/exercises Grid Cards & '3D guides' Quick-Filter (O(1) lookup, 0 WebGL)"]
    Modal["/exercises — ExerciseLibraryDetailModal ('Image/Muscle map' | '3D' + 'Load demo' video)"]
    Plan["/plan — WorkoutDayCard ('3D Form' pill + 'Avoid: <mistake>' chips)"]
    Logger["/workout/:planId/:day — WorkoutLogger ('3D Form' pill + collapsible mistake chips)"]
  end

  Cards --> Modal
  Modal -->|"Tab = '3D' (React.lazy)"| Viewer["Exercise3DViewer (data-vaul-no-drag, scrubber, reduced-motion, context-loss guard)"]
  Plan --> Sheet["Exercise3DSheet (vaul Drawer on phone / Dialog on desktop)"]
  Logger --> Sheet
  Sheet -->|"React.lazy on open, dispose() on close"| Viewer

  subgraph Core["src/features/exercise-3d/ (Zero Network Before Explicit Tap)"]
    Map["motionMap.ts: WGER ID + equipmentRules movementId + slug (250+ lifts)"]
    Manifest["pinnedMotionManifest.json: Static ~18-35 KB MIT metadata"]
    I18n["localize3D.ts: 22 muscles + ~60 mistake cues in en, es, de, pt"]
    Credits["Exercise3DCredits: Portals IP notice & MIT attributions to Details"]
  end

  Cards --> Map
  Modal --> Map --> Manifest
  Plan --> Map
  Logger --> Map
  Viewer --> I18n
  Viewer --> Credits
  Viewer -->|"Explicit user tap only"| Cache["Workbox CacheFirst (Web/Android) + NSURLCache immutable (iOS)"]
  Cache --> CDN[("$0 Cloudflare Pages / GitHub Pages: fitwizard-3d-assets/v2-f28f0b3")]
```

---

## 4.5 Multi-AI Parallel Execution Map (Now That Stages 1 & 2 Are Merged)

If running multiple AI agents simultaneously on separate `git worktree` branches off `feature/3d-exercise-player`:

| Wave | Can Run in Parallel | Owned Files (Stay in Lane) | Shared File Rule |
|---|---|---|---|
| **Wave 2 (Ready Now)** | **Agent A — Stage 3 (`R-14`..`R-16`)**<br>**Agent B — Stage 4 (`R-17`..`R-21`)**<br>**Agent C — Stage 5 Translations (`R-23`..`R-24`)** *(hold `R-22` map expansion for Wave 3)*<br>**Agent D — Stage 6 (`R-26`..`R-31`)** | • **Stage 3:** `ExerciseLibraryCard.tsx`, `catalogView.ts`, `ExerciseLibraryPage.tsx`, `ExerciseLibraryDetailModal.tsx`<br>• **Stage 4:** `motionMap.ts`, `pinnedMotionManifest.json`, `Exercise3DSheet.tsx`, `WorkoutDayCard.tsx`, `WorkoutLogger.tsx`<br>• **Stage 5 (`R-23`..`R-24`):** `localize3D.ts`, `AboutSupportCard.tsx` / Settings<br>• **Stage 6:** `scripts/export-3d-assets.mjs`, `vercel.json`, `vite.config.ts`, `policyData.ts`, `DATA_INVENTORY.md`, `SECURITY.md` | • Only **one** agent touches `motionMap.ts` at a time (**Stage 4** in Wave 2, then **Stage 5 `R-22`** in Wave 3). Never hand-merge `pinnedMotionManifest.json`—re-run `npm run build:3d-manifest`.<br>• Group new keys in `src/locales/{en,es,de,pt}.json` cleanly and run `localeParity.test.ts` after each merge.<br>• Write per-agent notes (`handoffs/stage-N.md`) if parallel, then fold into this master file on merge. |
| **Wave 3** | **Stage 5 Catalog Expansion (`R-22`, `R-25`)** | `motionMap.ts`, `pinnedMotionManifest.json` | Runs after Stage 4 merges. |
| **Wave 4** | **Stage 7 (`R-32`..`R-35`)** | `playwright/exercise-3d.smoke.spec.ts` + beta deploy | Runs after Stages 3–6 merge. |

---

## 5. Master Sequential Run-On Checklist (`Stage 1` → `Stage 7`)

> Execute in order. Mark `[x]` with UTC timestamp and commit SHA as each stage finishes.

### Baseline — Phase A Spike & Step 1 (`COMPLETED`)
- [x] `R-01` (`f4d88a6`, `2026-12-27T03:07Z`) Created `feature/3d-exercise-player` from `preview_b` (`85dc681`); preserved `AGENTS.codex.md` untracked.
- [x] `R-02` (`f4d88a6`, `2026-12-27T03:07Z`) Installed `three` & `@types/three` (`^0.188.0`); vendored `web/src/player` & `vendor/LICENSE.md` @ `f28f0b3`.
- [x] `R-03` (`f4d88a6`, `2026-12-27T03:07Z`) Added `'exercise3d'` flag, `getExercise3DBaseUrl()` (HTTPS + loopback + `DEV` LAN), `isExercise3DEnabled()`, and `npm run serve:3d-data`.
- [x] `R-04` (`f4d88a6`, `2026-12-27T03:07Z`) Built `motionCatalog.ts`, `motionMap.ts` (119 entries / 84 clips), `muscles.ts`, `webgl.ts`, `bodyPrefs.ts`, `useExercise3D.ts`, `Exercise3DViewer.tsx`, and lazy modal tab in `ExerciseLibraryDetailModal.tsx` (1,910 passing tests).

---

### Stage 1 (Side Quest 1 — Quick Win) — Clean Exercise Copy & Zero-Warning Repo (`COMPLETED 2026-12-27T13:24Z`)
*Est. 5-hour burn: **+3% to +5%** · Weekly: **+1%***
- [x] `R-05` (`2026-12-27T13:24Z`) Stripped `"Translated with DeepL.com (free version)"` watermarks in `src/features/exercise-library/utils.ts` (`stripTranslationWatermark` inside `stripHtml`) and `src/features/exercise-library/display.ts` (`reviewedDescription`), with regression coverage in `src/features/exercise-library/__tests__/display.test.ts`.
- [x] `R-06` (`2026-12-27T13:24Z`) Fixed the repo's last 4 ESLint warnings across `src/components/measurements/BodyTracker.tsx`, `src/hooks/useExerciseInteraction.ts`, and `eslint.config.js` (`SupersetIndicator.tsx` Fast Refresh scope); verified `npm run lint` exits with **`0 errors, 0 warnings`**.
- [x] `R-07` (`2026-12-27T13:24Z`) Verified `npm run lint`, `npm run typecheck`, `display.test.ts` (26/26), and `normalize.test.ts` (6/6), committed Stage 1 atomically, and updated Section 1 ledger.

---

### Stage 2 (Phase 1) — Zero-Pre-Click Manifest, Precache Exclusion, Drawer Touch & Viewer Hardening (`COMPLETED 2026-12-27T13:30Z`)
*Est. 5-hour burn: **+12% to +16%** · Weekly: **+2% to +3%***
- [x] `R-08` (`2026-12-27T13:30Z`) Created `scripts/build-3d-motion-manifest.mjs` (`npm run build:3d-manifest`) and generated `src/features/exercise-3d/data/pinnedMotionManifest.json` (84 clips, 33.0 KB compact).
- [x] `R-09` (`2026-12-27T13:30Z`) Updated `src/features/exercise-3d/motionCatalog.ts` (`getPinnedMotionExercise`) & `useExercise3D.ts` to resolve mapped exercises **synchronously offline** with **0 pre-click network requests**.
- [x] `R-10` (`2026-12-27T13:30Z`) Added `'**/Exercise3DViewer-*.js'` to `workbox.globIgnores` in `vite.config.ts` (verified `dist/sw.js` precache dropped by **539.7 KiB**, from 5,044.58 KiB to 4,504.89 KiB, with 0 `Exercise3DViewer` entries).
- [x] `R-11` (`2026-12-27T13:30Z`) Hardened `src/features/exercise-3d/components/Exercise3DViewer.tsx` (+ `resetView()` on `ExercisePlayer`): `data-vaul-no-drag` on canvas & scrubber, `baseUrl` in load effect deps, `!prefersReducedMotion` pause-at-peak parity, `initialMistakeId` & `initialMuscleIndex` props, `webglcontextlost` recovery, DOM-ref frame scrubber (0 per-frame React re-renders), `Start`/`Peak` pose buttons, and `Reset camera` (+ 4-locale keys).
- [x] `R-12` (`2026-12-27T13:30Z`) Portaled pre-click IP disclosure (`notice3d`, linked via `aria-describedby`) and active MIT attributions (`Mustafa Cihat Aykaş` + `devteamdrew / gym3d` + `MIT` link) into `demoInfo` (`Exercise information → Details`) inside `ExerciseLibraryDetailModal.tsx`.
- [x] `R-13` (`2026-12-27T13:30Z`) Updated `useExercise3D.test.ts`, `Exercise3DViewer.test.tsx`, and `ExerciseLibraryDetailModal.test.tsx` (83/83 targeted tests passing, `npm run lint` `0 errors, 0 warnings`, `typecheck` clean, `bundle:report` clean), committed Stage 2, and updated Section 1 ledger.

---

### Stage 3 (Side Quest 2) — `/exercises` 3D Discovery Filter, Card Badge & Interactive Muscle Badges (`COMPLETED 2026-12-27T18:20Z`)
*Est. 5-hour burn: **+5% to +8%** · Weekly: **+1% to +2%***
- [x] `R-14` (`2026-12-27T18:20Z`) In `src/features/exercise-library/components/ExerciseLibraryCard.tsx`, added a compact `3D` pill badge (`data-testid="exercise-card-3d-badge"`) when `isExercise3DEnabled() && resolveExercise3DMotionId(exercise) !== null` (O(1) synchronous lookup, zero Three.js import, zero WebGL on cards), covered by `ExerciseLibraryCard.test.tsx`.
- [x] `R-15` (`2026-12-27T18:20Z`) In `src/features/exercise-library/catalogView.ts`, `components/ExerciseLibraryFilters.tsx`, and `components/ExerciseLibraryPage.tsx`, added the `only3D` (`"3D guides"`) quick-filter `ToggleChip` (`fillWhenPressed={false}`) alongside `Favorites` and `Fits my setup` when `isExercise3DEnabled()` is true (+ 4-locale keys & `catalogView.test.ts` / `ExerciseLibraryFilters.test.tsx` tests).
- [x] `R-16` (`2026-12-27T18:20Z`) Expanded `findMatchingMotionMuscleIndex()` in `src/features/exercise-3d/muscles.ts` and made primary & secondary *Muscles worked* badges interactive in `src/features/exercise-library/components/ExerciseLibraryDetailModal.tsx` when matching a 3D clip muscle: tapping switches to the `3D` tab and isolates the matching 3D muscle (`initialMuscleIndex`), with toggle-back to all muscles (`0`). Verified `lint` (`0 errors, 0 warnings`), `typecheck`, 33/33 targeted suites (398 tests), `build`, and `bundle:report`.

---

### Stage 4 (Phase 2) — Universal Surfaces: Plan View & Active Workout Logger (`Exercise3DSheet`) (`COMPLETED 2026-12-27`)
*Est. 5-hour burn: **+18% to +24%** (run `/compact` before starting if >70% 5-hr used) · Weekly: **+4%***
- [x] `R-17` Extend `resolveExercise3DMotionId` in `src/features/exercise-3d/motionMap.ts` to accept `Exercise | ExerciseLibraryRecord` and resolve in 3-tier order (**D5**): `exercise.id` → `movementId(exercise)` (from `src/lib/equipmentRules.ts`) → `slug`. Add mappings for every canonical `movementId` family in `equipmentRules.ts` (`bench_press`, `incline_bench`, `close_grip_barbell_bench_press`, `dumbbell_bench_press`, `incline_dumbbell_press`, `push_up`, `barbell_row`, `barbell_rear_delt_row`, `dumbbell_row`, `bent_over_two_dumbbell_row`, `seated_cable_row`, `face_pull`, `lat_pulldown`, `pull_up`, `chinup`, `overhead_press`, `dumbbell_shoulder_press`, `pike_pushup`, `leg_press`, `smith_machine_squat`, `squat`, `front_squat`, `bodyweight_squat`, `cossack_squat`, `goblet_squat`, `deadlift`, `romanian_deadlift`, `hip_thrust`, `kettlebell_swing`, `single_leg_rdl`, `glute_bridge`, `band_good_morning`, etc.) and re-run `scripts/build-3d-motion-manifest.mjs`.
- [x] `R-18` Build `src/features/exercise-3d/components/Exercise3DSheet.tsx`: single-instance responsive modal (`vaul` `Drawer` on phone with `data-vaul-no-drag`, `Dialog` on tablet/desktop) that lazy-loads `Exercise3DViewer` with optional `initialMistakeId`, displays MIT attribution footer, and calls `dispose()` on close.
- [x] `R-19` Wire **`src/components/plan/WorkoutDayCard.tsx` (`/plan`)** (**D4**, outside `ExerciseSetup`):
  - Render a `"3D Form"` ghost action button right next to `Tips` and `Swap` when 3D is available for `ex.exercise`.
  - Inside `<CollapsibleContent>` (*Coaching cues*), render clickable `"Avoid: <mistake.label>"` pills from `pinnedMotionManifest` that open `Exercise3DSheet` directly on that mistake comparison.
- [x] `R-20` Wire **`src/components/logging/WorkoutLogger.tsx` (`/workout/:planId/:dayIndex`)** (**D4**, lines 425–436 outside `ExerciseSetup`):
  - Render a `"3D Form"` outline button right beside `"Equipment busy? Swap"` (`t('gear.busy')`).
  - Add a compact collapsible *"Form cues & common mistakes"* bar with `prescription.exercise.cues` + clickable `"Avoid: <mistake.label>"` chips launching `Exercise3DSheet` on that mistake.
- [x] `R-21` Add unit/integration tests in `WorkoutDayCard.test.tsx`, `WorkoutLogger.exercises.test.tsx`, and `Exercise3DSheet.test.tsx`; run full quality gates, commit Stage 4, and update Section 1 ledger.

**Stage 4 build notes (where the code differs from the tasks above):**
- Plan and logger use a synchronous `getAvailableExercise3D()` (`availability.ts`), so list rows need no per-row hook or loading state.
- Only movement families with a clip of the same movement and equipment are mapped (108 clips in the manifest). Unmapped lifts, e.g. `wger:1652` dumbbell Romanian deadlift, show no 3D controls.
- `Tips` on `/plan` now also appears for exercises with mistake chips but no coaching cues.
- The logger's cues bar only renders when 3D is available, so production is unchanged while the flag is off.
- The sheet shows the download/IP notice after opening; the library modal offers it before the tap. Decide in Stage 6 (`R-29`) whether plan/logger need it up front.
- `movementId()` now accepts `Pick<Exercise, 'id' | 'canonicalId'>`.

---

### Stage 5 (Phase 3) — 250+ Mapped Exercises, Multilingual Mistake/Muscle Cues & Settings Toggle (`COMPLETED 2026-12-27`)
*Est. 5-hour burn: **+18% to +25%** (run `/compact` first) · Weekly: **+4% to +5%***
- [x] `R-22` Run `node scripts/suggest-3d-motion-map.mjs /tmp/talktofit-3d-exercises/data/catalog.json`, manually verify and approve ~130+ additional exact/high-confidence WGER & legacy mappings in `motionMap.ts` (reaching **250+ total mapped entries** with zero ambiguous movement attachments), and regenerate `pinnedMotionManifest.json`.
- [x] `R-23` Create `src/features/exercise-3d/localize3D.ts` and add translations across `src/locales/{en,es,de,pt}.json` for:
  - All 22 fixed 3D muscle labels (`Quads`, `Glutes`, `Adductors`, `Hamstrings`, `Lower Back`, `Core`, `Upper Back`, `Forearms`, `Traps`, `Front Delts`, `Triceps`, `Side Delts`, `Hip Flexors`, `Biceps`, `Calves`, `Abductors`, `Obliques`, `Rear Delts`, `Tibialis`, `Chest`, `Lats`, `Neck`).
  - The ~60 recurring mistake cue IDs/labels (`knees`, `heels`, `back`, `flare`, `half`, `lean`, `hips`, `tempo`, `arch`, `shrug`, `swing`, `lockout`, etc.), falling back cleanly to `mistake.label` for rare one-off cues.
- [x] `R-24` Expose a default 3D Body Model selector (`Female` / `Male`, reading/writing `useExercise3DBodyPref()` — **D7**, independent of Nutrition profile) in Settings / About alongside `ExerciseLibraryStatus` (visible when `isExercise3DEnabled()` is true).
- [x] `R-25` Verify `localeParity.test.ts`, `coachWording.test.ts`, `motionMap.test.ts`, and full test suite pass; commit Stage 5 and update Section 1 ledger.

**Stage 5 build notes:**
- `motionMap.ts` has 437 entries over 264 clips. New matches were reviewed by hand for movement and equipment (clip `prop` header); `floor_press` maps to the barbell clip, and `wger:1392`, `wger:1638` and `squat_with_bands` stay unmapped on purpose.
- Second matching pass (27 December 2026): 131 more entries and 56 more clips, so 568 entries over 320 clips. Exercise library records with a guide went from 188 to 275 of 986; the older built-in list from 229 to 273 of 956. Same movement and same equipment only; no existing match changed. **The bundle must be redeployed to Cloudflare before these 56 clips load** (1,420 files, 150 MB raw).
- Browse screen (27 December 2026): `/exercises/3d` lists all 680 movements from `data/fullMotionCatalog.json` (animation, muscles and mistakes; no written steps; names in English). The export now ships every movement: 2,930 files, 283 MB, deployed to Cloudflare and all responding.
- All 21 muscle names in the bundled clips and all 106 distinct mistake labels are translated under `motion3d.*`, keyed by the English label (ids are not unique across clips).
- The manifest is now about 104 KB compact (lazy exercise chunk). Initial download went from 446.0 to 454.5 KB gzip, mostly translations.
- The body-model setting is in Profile → About & Support. It is a display setting, so "Erase data on this device" leaves it, like theme and language (note for `R-30`).

---

### Stage 6 (Phase 4) — $0 Pruned Asset Export, CSP, Offline Cache & Legal/Store Compliance
*Est. 5-hour burn: **+15% to +20%** (run `/compact` first) · Weekly: **+3% to +4%***
- [x] `R-26` Build `scripts/export-3d-assets.mjs` (`npm run export:3d-assets`):
  - Reads `EXERCISE_3D_MOTION_MAP`, parses each mapped clip's TTF1 header (`clips/<id>-female.bin` & `clips/<id>-male.bin`), collects **only** the referenced `rigs/*.{json,bin}`, `skins/{female,male}.jpg`, and `equipment/*.{json,bin}` (~50–95 MB raw / ~30–55 MB gzip instead of 295 MB).
  - Writes a clean static bundle to an output directory (`dist-3d-assets/v2-f28f0b3/`) complete with SHA-256 `manifest.json`, `LICENSE.txt` (`Mustafa Cihat Aykaş` + `devteamdrew/gym3d`), and Cloudflare Pages `_headers` (`Access-Control-Allow-Origin: *` + `Cache-Control: public, max-age=31536000, immutable` — **D1, D2**).
- [x] `R-27` Update `vercel.json` `Content-Security-Policy` (`connect-src` for `.json`/`.bin` and `img-src` for `skins/*.jpg`) with the chosen `$0` Cloudflare Pages / GitHub Pages asset origin and update `docs/SECURITY.md`.
- [x] `R-28` Add Workbox `runtimeCaching` `CacheFirst` rules in `vite.config.ts` (**D2**):
  - `Exercise3DViewer-*.js` lazy chunk cached on first 3D open.
  - 3D asset origin (`/v2-f28f0b3/`) cached in `cacheName: 'exercise-3d-assets'` (`maxEntries: 80`, `maxAgeSeconds: 30 * 24 * 60 * 60`, `cacheableResponse: { statuses: [200] }`) for offline gym replay on Web/PWA and Android (paired with immutable `NSURLCache` on iOS).
- [x] `R-29` Update `/legal` (`src/components/legal/policyData.ts` + `src/locales/{en,es,de,pt}.json`):
  - Add `legal.terms.licence.exercise3d` under `terms-licence` (crediting Mustafa Cihat Aykaş MIT and `devteamdrew/gym3d` MIT; noting TalktoFit trademarks are excluded/unused).
  - Add `legal.privacy.recipients.exercise3d_cdn` under `who-receives-it` (disclosing that tapping `3D` fetches public motion files from FitWizard's static asset host, which sees the device IP address).
- [x] `R-30` Add 3 rows to `docs/store/DATA_INVENTORY.md` (ADR 10):
  1. *Consent & app settings:* `fitwizard.exercise3d.prefs.v1` (`localStorage`, device-only UI body toggle, sent to Nobody).
  2. *Caches:* `exercise-3d-assets` (Service Worker Cache Storage / HTTP cache, public 3D rigs & clips, no personal data).
  3. *Data sent off the device:* 3D exercise asset fetches (requested clip/rig URL + IP address sent to static asset host only on explicit `3D` tap).
- [x] `R-31` Run `policyLanguages.test.tsx`, `localeParity.test.ts`, `npm run lint`, `npm run typecheck`, `npm run test:run`, and `npm run build`; commit Stage 6 and update Section 1 ledger.

**Stage 6 build notes (2026-12-27):**
- Asset host is live: `https://fitwizard-3d-assets.pages.dev` (Cloudflare Pages project `fitwizard-3d-assets`, production branch `main`). All 1,150 files matched the bundle by SHA-256 with `immutable` caching. Redeploy with `npx wrangler pages deploy dist-3d-assets --project-name=fitwizard-3d-assets --branch=main`.
- `R-27`: `vercel.json` allows that origin in `connect-src` and `img-src`. A production build served with that policy loaded a guide from the live host with no violations, fetched nothing before the tap, and cached the files in `exercise-3d-assets`.
- For `R-33`: set `VITE_FEATURE_3D_EXERCISES=true` and `VITE_EXERCISE_3D_BASE_URL=https://fitwizard-3d-assets.pages.dev/v2-f28f0b3`.
- `R-26`: the publishable bundle is built in `dist-3d-assets/` (git-ignored) from `f28f0b3`: 1,153 files, 124 MB raw / 66 MB gzip, largest 1.2 MB (above the 95 / 55 MB estimate). All 528 clips (264 × 2 body models) loaded through the vendored player from the bundle. Rebuild with `npm run export:3d-assets -- /path/to/clone-at-f28f0b3`; `/tmp/talktofit-3d-exercises` is a different commit (`af19398`) and is refused.
- `_headers` is written to the root of `dist-3d-assets/` (Cloudflare Pages reads it there), not inside `v2-f28f0b3/`.
- The export omits `catalog.json`: every mapped clip is in the bundled manifest.
- Checked against `f28f0b3`: the bundled manifest is byte-identical, all 264 clips use the same rig and equipment as the `af19398` data, and the 680 clip ids match the test fixture.
- Legal text names **Cloudflare** as the host; change it in all four locales, `docs/privacy-policy.md` and `DATA_INVENTORY.md` if another host is used.
- Resolved 2026-12-27: on `/plan` and `/workout` the sheet shows the download notice with a `Show 3D guide` button and fetches nothing until it is pressed; remembered in memory for the visit only (no new stored data).

---

### Stage 7 (Phase 5) — Playwright E2E Suite, `preview_b` Beta Rollout & Physical Phone Gate
*Est. 5-hour burn: **+12% to +16%** · Weekly: **+2% to +3%***
- [x] `R-32` Create `playwright/exercise-3d.smoke.spec.ts` (Chromium + WebKit, desktop + 390×844 phone):
  - Verifies **0 requests** to the 3D asset origin before clicking `3D`.
  - Verifies `only3D` quick-filter, `3D` tab playback, muscle badge & chip isolation, `Mistake` vs `Correct form` toggle, frame scrubber, and `Female`/`Male` persistence.
  - Verifies opening & closing `Exercise3DSheet` from `/plan` and `/workout` (including clicking an `"Avoid: <mistake>"` chip) and confirms clean fallback to static media on HTTP 503.
  - Runs `@axe-core/playwright` contrast & keyboard-focus checks on all 3D controls in light & dark themes.

**`R-32` notes (2026-12-27):** run with `npm run test:playwright:3d` (own config and build with the flag on; excluded from the default Playwright run, so CI does not run it yet). 20 tests pass: Chromium and WebKit, desktop and 390×844. They use the live asset host, so they need network. On this Mac Chromium needed `PLAYWRIGHT_CHROMIUM_EXECUTABLE` pointed at the installed 1243 headless shell. They caught a dark-theme contrast failure on `Show 3D guide`, now fixed. The airplane-mode check stays in `R-34`.

- [ ] `R-33` Deploy companion `fitwizard-3d-assets` repo to Cloudflare Pages Free (or GitHub Pages) and enable `VITE_FEATURE_3D_EXERCISES=true` + `VITE_EXERCISE_3D_BASE_URL=https://<your-3d-assets-domain>/v2-f28f0b3` on **`preview_b` (Vercel Beta)** (**D8** — keeping `main` / v1 store flag `false` until `R-34` passes).
- [ ] `R-34` **Lincoln Physical Device Sign-Off Gate:**
  - Test on physical **iPhone** (Safari PWA + Capacitor build) and physical **mid-range Android**: verify 60fps playback, touch-orbit inside the phone drawer (`data-vaul-no-drag`), thermal/battery behavior over ~2 minutes, cellular first-clip load time, and airplane-mode offline replay of a previously viewed lift.
- [ ] `R-35` After `R-34` sign-off: add release-notes entry per `docs/ABOUT_PAGE.md`, open PR into `preview_b`, and flip `VITE_FEATURE_3D_EXERCISES=true` for production / store builds when ready.
