# 3D Asset & API IP Privacy — Live Staged Implementation Plan (`IP_privacy_implementation_plan.md`)

> **Live Multi-Agent & Human Execution Protocol (Mandatory):**
> 1. **Canonical Shared Path:** `docs/IP_privacy_implementation_plan.md` (accessible to Lincoln, Codex, Claude Code, Antigravity/Gemini, and Cursor).
> 2. **Live Checkbox Tracking:** As you work, immediately update `- [ ]` → `- [x]` in **both** the **Master Phase Checklist** and the active **Phase Checklist**, and log a checkpoint row in the **Live Execution & Handoff Ledger** below.
> 3. **Strict Phase-Gate Rule:** **Do NOT start Phase `N + 1` until every sub-task AND the `Phase N Exit Gate` verification command in Phase `N` are `[x]` with passing output.** If any check fails, fix it inside Phase `N` before advancing.
> 4. **Clean Worktree Bootstrap:** If running in a fresh git worktree where `node_modules/` is absent, run `npm ci` once before running Phase 1 exit gates. Never commit secrets or `.env*` files.

---

## Master Phase Checklist (Live Status)

- [x] **Phase 1 — Backend Privacy Foundation: Ephemeral IP Tokenization & `/api/exercise-3d` Proxy** (`api/_lib/guard.ts`, `exercise3dEndpoints.ts`, `api/exercise-3d.ts`, `scripts/devApi.ts` + API/ESM tests green)
- [x] **Phase 2 — Infrastructure Hardening: CSP Tightening, Vercel Rewrites & Offline Cache** (`vercel.json`, `vite.config.ts`, `csp.test.ts`, `.env.example` green)
- [x] **Phase 3 — Frictionless 1-Tap 3D Playback: Clean 3D Canvas & Zero IP Popup** (`featureFlags.ts`, delete `Exercise3DNoticeGate.tsx` & `noticeConsent.ts`, update 3D sheet/modal & unit tests green)
- [x] **Phase 4 — Clear Data-Retrieval Communication: About Surfaces, 4-Locale Legal Policy & Data Inventory** (`Exercise3DBodySetting.tsx`, `About.tsx`, `policyData.ts`, `en/es/de/pt` locales, `DATA_INVENTORY.md`, `SECURITY.md`, `privacy-policy.md`, `PRIVACY_FOR_REVIEW.md` green)
- [ ] **Phase 5 — End-to-End Verification & Full Release Quality Gate** (`playwright.exercise3d.config.ts`, `exercise-3d.smoke.spec.ts`, `lint`, `typecheck`, `test:run`, `build` all green)
- [ ] **Final Human & Privacy Sign-Off (Lincoln)**

---

## Live Execution & Handoff Ledger

| UTC Timestamp | Actor / AI | Phase | Commit / Worktree State | Evidence / Notes |
|---|---|---|---|---|
| `2027-01-02T02:02Z` | Antigravity | Plan Authored (`v1.0`) | `hide_exercise_ip_address` (clean, 0 app files modified) | Finalized 5-phase live plan incorporating clean 3D canvas + About & Legal IP communication lane. Ready for Phase 1. |
| `2027-01-02T03:41Z` | Claude Code | Phases 1–4 done, Phase 5 part done | `hide_exercise_ip_address` (uncommitted) | Gates 1–4 green; full Vitest, typecheck and build green. **Open:** 5.2 (1 existing lint warning in `ErrorBoundary.tsx`, not from this work); 5.6 WebKit not run (browser not installed). Chromium: 35/36, then the one failing test passed 12/12 on repeat. Fixed a plan bug: the path allowlist refused `equipment/swing-bell-R` (capital), which broke kettlebell swing guides. All 2,930 published file names now pass it; largest file checked is 1.3 MB. |

---

## Goal Description & Background

Currently, opening any 3D exercise form guide (`/exercises`, `/exercises/3d`, `/plan`, or `/workout`) interrupts the user with [Exercise3DNoticeGate.tsx](../src/features/exercise-3d/components/Exercise3DNoticeGate.tsx):

> *"Opening the 3D form guide downloads public motion files from the configured 3D asset host, which receives your IP address."* → **[Show 3D guide]**

### Root Causes
1. **Direct Cross-Origin CDN Fetch:** The browser/WebView fetches `.bin`, `.json`, and `.jpg` files directly from `https://fitwizard-3d-assets.pages.dev` (Cloudflare Pages), exposing the user's IP address and `User-Agent` to a separate external host just to view an exercise animation.
2. **Raw IP Strings Held in Rate-Limiter Memory:** [api/_lib/guard.ts](../api/_lib/guard.ts) currently stores raw client IP strings in serverless function memory (`Map<string, { start, count }>`) for the lifetime of the function instance to enforce per-minute rate limits.
3. **Jarring UX vs. Clear Transparency:** Showing an alarming IP warning right inside a workout sheet makes users feel tracked, whereas FitWizard's actual privacy model sends **zero personal, account, or workout data** when loading public 3D movement geometry.

### Locked Product & Architecture Decisions (Lincoln, 2027-01-01)

| # | Area | Locked Decision |
|---|---|---|
| **D1** | **3D Canvas UX** | **Zero popup and zero extra text over the 3D canvas.** Remove `Exercise3DNoticeGate` completely so 3D guides open and play **immediately in 1 tap**, while preserving **0 pre-click network requests** before a user taps into a 3D guide. |
| **D2** | **Network IP Shielding** | Route all 3D asset downloads through a **first-party Edge-cached Vercel proxy** (`/api/exercise-3d/<version>/...`), mirroring `/api/proxy-wger`. Strip all client headers (`X-Forwarded-For`, `User-Agent`, `Cookie`, `Referer`) so upstream Cloudflare Pages **only ever sees FitWizard's server IP**, never the user's IP or device. Cache immutably at Vercel's Edge CDN (`s-maxage=31536000, immutable`) and on the device (`CacheFirst` / iOS `NSURLCache`). |
| **D3** | **Ephemeral IP Tokenization** | In `api/_lib/guard.ts`, immediately tokenize incoming client IPs using a one-way `HMAC-SHA256` digest keyed by an ephemeral 256-bit random secret generated in RAM per function boot. Rate limiting works identically while **zero raw IP addresses are ever stored in application memory, disk, or logs**. |
| **D4** | **Clear Lane of Communication (About + Legal)** | Keep workout screens friction-free while maintaining a **transparent, plain-English communication lane** in **About** (`/about` + `Profile → About & Support`) and **Legal** (`/legal` Privacy Policy + `DATA_INVENTORY.md`) explaining exactly how FitWizard retrieves data, who sees an IP address, and what never leaves the device. |

```mermaid
sequenceDiagram
    participant Device as "User Device (Web / iOS / Android)"
    participant Cache as "On-Device Cache (Workbox / NSURLCache)"
    participant Edge as "FitWizard First-Party (/api/exercise-3d)"
    participant Storage as "Upstream 3D Bundle (Cloudflare Pages)"

    Device->>Cache: Tap 3D Exercise (0 pre-click traffic, clean canvas, no IP popup)
    alt Cached on Device
        Cache-->>Device: Instant offline playback (0 network requests)
    else First Open of This Guide
        Cache->>Edge: GET /api/exercise-3d/v2-f28f0b3/clips/<id>-female.bin
        Note over Edge: Tokenizes IP via ephemeral HMAC-SHA256 for rate limit (raw IP discarded)
        alt Cached at Vercel Edge CDN (s-maxage=31536000, immutable)
            Edge-->>Device: Immutable binary response
        else Cold Edge Region
            Edge->>Storage: Clean server fetch (NO user IP, NO User-Agent, NO cookies)
            Storage-->>Edge: Public MIT 3D mesh/clip bytes
            Edge-->>Device: Cache-Control: public, max-age=31536000, s-maxage=31536000, immutable
        end
        Device->>Cache: Persist locally for offline gym replay
    end
```

---

## Data Retrieval & IP Communication Matrix (Single Source of Truth)

> [!IMPORTANT]
> Every UI note in **About** and every disclosure in **Legal** (`/legal`, `DATA_INVENTORY.md`, `privacy-policy.md`, `PRIVACY_FOR_REVIEW.md`) MUST align strictly with this matrix—never overclaiming ("no server ever sees an IP") and never under-explaining ("why a proxy protects you").

| Retrieval Feature | When It Runs | How Data Is Retrieved | Who Sees User's IP? | Does FitWizard Store Raw IP? | Personal / Workout Data Sent? | Where Communicated |
|---|---|---|---|---|---|---|
| **Workout Plans & Logging (Guest Mode)** | Anytime | 100% on-device rules engine & IndexedDB / app files | **Nobody** (works offline) | No | **None** | Welcome Tray, `/about`, `/legal` |
| **App Hosting & `/api/*` Requests** | Loading web app or calling `/api/*` | First-party HTTPS to FitWizard's host (Vercel) | **Vercel** (first-party host handling the connection, per Vercel's hosting policy) | **No** — `guard.ts` converts IP in RAM into an irreversible ephemeral `HMAC-SHA256` token for 1-min abuse limits | **None** | `/legal` (*Technical data*, *Vercel*, *Data retention*) |
| **3D Exercise Form Guides** *(New Proxy)* | Only when user taps `3D`, `3D Form`, `Avoid: <mistake>`, or a 3D movement | Device → `/api/exercise-3d/*` (Edge-cached) → server-to-server fetch from upstream 3D bundle; cached locally on device after first open | **First-party Vercel only.** Upstream 3D file storage (Cloudflare) sees **Vercel's server IP**, **never** the user's IP or `User-Agent` | **No** (ephemeral HMAC token on uncached hits only) | **None** — only public movement/rig filenames (`clips/<slug>.bin`, `rigs/...`, `skins/...`) | `Profile → About & Support` (3D setting note), `/about`, `/legal`, `DATA_INVENTORY.md` |
| **wger Exercise Catalog Sync** | Background catalog refresh | Device → `/api/proxy-wger` → server-to-server fetch from `wger.de` | **First-party Vercel only.** `wger.de` sees Vercel's IP | **No** (ephemeral HMAC token) | **None** (pagination only) | `/about`, `/legal`, `DATA_INVENTORY.md` |
| **API Ninjas Quotes & Fallback Search** | Daily quote; searches with `<5` local hits | Device → `/api/motivation-quote` or `/api/exercise-search-ninjas` → server-to-server | **First-party Vercel only.** API Ninjas sees Vercel's IP | **No** (ephemeral HMAC token) | Quote: **None**. Search: plain search text only | `/about`, `/legal`, `DATA_INVENTORY.md` |
| **wger Exercise Photos & Optional Videos** | Viewing exercise cards/details or tapping optional video | Direct browser/WebView `<img>` / `<video>` load from `wger.de` | **`wger.de`** receives user IP & requested image/video URL | No | **None** (no account/workout data) | `/about`, `/legal`, `DATA_INVENTORY.md` |
| **CrossFitOS `Load demo` Videos** | Only when user explicitly taps `Load demo` | Metadata via `/api/exercise-demo` (server); video stream direct from `crossfitos.com` | **`crossfitos.com`** receives user IP when streaming media | No | **None** (movement slug/search query only) | `sr-only` button hint, `/about`, `/legal`, `DATA_INVENTORY.md` |
| **Open Food Facts, Sentry, PostHog, Cloud Sync** | **Off by default** until explicit opt-in / sign-in | Direct or SDK calls gated by separate consent toggles / health-sync consent | Respective provider **only after opt-in** | No | Strictly scoped per opt-in toggle | `ConsentModal`, `HealthConsentDialog`, `Profile → Privacy Settings`, `/legal` |

---

## Phase 1: Backend Privacy Foundation — Ephemeral IP Tokenization & `/api/exercise-3d` Proxy

**Objective:** Eliminate raw IP storage from `api/_lib/guard.ts` using ephemeral in-memory `HMAC-SHA256` tokenization, and build the hardened `/api/exercise-3d` serverless proxy + Vite dev router with full unit and Node ESM load test coverage.

### Proposed Changes in Phase 1

#### [MODIFY] `api/_lib/guard.ts`
- Import `{ createHmac, randomBytes }` from `'node:crypto'`.
- Create `const INSTANCE_RATE_KEY_SECRET = randomBytes(32);` at module load and export:
  ```ts
  export function tokenizeClientIp(
    ip: string,
    secret: Uint8Array = INSTANCE_RATE_KEY_SECRET
  ): string {
    return createHmac('sha256', secret).update(ip).digest('base64url');
  }
  ```
- Update `createApiGuard` to pass `tokenizeClientIp(getClientIp(req))` into `limiter.check(...)` so raw IP strings never enter `windows: Map<string, ...>`.
- Widen `GuardResponse.end` to `end: (body?: Uint8Array | string) => unknown` to support binary `.bin` and `.jpg` responses.

#### [MODIFY] `api/_lib/testResponse.ts`
- Update `end: vi.fn((body?: Uint8Array | string) => { if (body !== undefined) response.body = body; response.ended = true; return response; })`.

#### [NEW] `src/lib/services/api/exercise3dEndpoints.ts`
- Pure Node-compatible ESM module (no `@/` aliases; explicit `.js` extensions if importing relative files so `functionsImports.test.ts` and `functionsLoad.test.ts` pass):
  - Validate `req.query?.path` against strict allowlist regex:
    `^v[0-9]+-[a-f0-9]{7,40}\/(?:clips\/[a-z0-9][a-z0-9_-]{0,127}\.bin|(?:rigs|equipment)\/[A-Za-z0-9][A-Za-z0-9_-]{0,127}\.(?:json|bin)|skins\/(?:female|male)\.jpg|(?:catalog|manifest)\.json)$`
  - Reject missing/array paths, `..`, encoded `%`, query strings, fragments, or unapproved file extensions with `400 INVALID_ASSET_PATH` before calling `fetch`.
  - Resolve upstream origin from server-only `env.EXERCISE_3D_UPSTREAM_URL` (default `https://fitwizard-3d-assets.pages.dev`; enforce `https:` except loopback `localhost`/`127.0.0.1`/`::1` for local testing).
  - Fetch upstream with `{ method, redirect: 'error', headers: { Accept: mime }, signal: controller.signal }` and an `8_000 ms` timeout—**never forwarding client IP, cookies, `Referer`, or `User-Agent`**.
  - Enforce a `4 MB` max payload guard (`EXERCISE_3D_MAX_BYTES`), set deterministic `Content-Type` (`application/octet-stream`, `application/json; charset=utf-8`, or `image/jpeg`), `X-Content-Type-Options: nosniff`, and `Cache-Control: public, max-age=31536000, s-maxage=31536000, immutable` on `200 OK` only (never cache errors). Support both `GET` and `HEAD`.

#### [NEW] `api/exercise-3d.ts`
- Vercel serverless function wrapping `handleExercise3DProxyRequest` with `createApiGuard({ methods: ['GET', 'HEAD'], limiter: createRateLimiter({ limit: 180 }) })` (`180/min` accommodates cold-loading several uncached clips + shared rig/equipment meshes in one minute).

#### [MODIFY] `scripts/devApi.ts`
- Widen `DevResponse.end` to accept `(body?: Uint8Array | string) => void`.
- Register `/api/exercise-3d` (`GET`, `HEAD`, `limit: 180`) and map clean subpaths `/api/exercise-3d/<subpath>` into `query.path = decodeURIComponent(subpath)` (rejecting malformed URI encoding or duplicate `?path=` parameters with `400`), while leaving unrelated paths like `/api/exercise-3d-extra` untouched (`return false`).

#### [MODIFY] `api/_lib/guard.test.ts`, `api/_tests/functionsImports.test.ts`, `scripts/devApi.test.ts` & [NEW] `api/_tests/exercise-3d.test.ts`
- `guard.test.ts`: Assert `createApiGuard` passes a 43-char base64url HMAC digest (never containing the raw IP) to `limiter.check`, and different 32-byte secrets produce distinct tokens.
- `functionsImports.test.ts`: Add `'api/exercise-3d.ts'` to the expected function list.
- `exercise-3d.test.ts`: Test binary clip proxying, header stripping (prove client IP, cookie, and User-Agent never appear in outbound `fetch`), `.json`/`.bin`/`.jpg` MIME types, `HEAD` handling, path traversal/SSRF rejection, Capacitor CORS (`capacitor://localhost`, `https://localhost`) vs. unknown origin `403`, uncached `404`/`504` error handling, and `180/min` burst rate limiting.
- `devApi.test.ts`: Test `/api/exercise-3d/v2-f28f0b3/clips/...` binary routing and confirm `/api/exercise-3d-extra` returns `false`.

### Phase 1 Checklist
- [x] **1.1** Implement `tokenizeClientIp` and binary `end(body)` support in `api/_lib/guard.ts` and `api/_lib/testResponse.ts`.
- [x] **1.2** Create `src/lib/services/api/exercise3dEndpoints.ts` and `api/exercise-3d.ts`.
- [x] **1.3** Wire `/api/exercise-3d` and `/api/exercise-3d/*` subpath routing in `scripts/devApi.ts`.
- [x] **1.4** Add and update unit/ESM load tests in `api/_lib/guard.test.ts`, `api/_tests/exercise-3d.test.ts`, `api/_tests/functionsImports.test.ts`, and `scripts/devApi.test.ts`.
- [x] **1.5 (Phase 1 Exit Gate — MUST PASS BEFORE PHASE 2)** Run API typecheck and all API/ESM/dev-router tests:
  ```sh
  npx tsc -p api/tsconfig.json --noEmit && npx vitest run api/_lib/guard.test.ts api/_tests/exercise-3d.test.ts api/_tests/functionsImports.test.ts api/_tests/functionsLoad.test.ts scripts/devApi.test.ts
  ```

---

## Phase 2: Infrastructure Hardening — CSP Tightening, Vercel Rewrites & Offline Cache

**Objective:** Route `/api/exercise-3d/(.*)` on Vercel, lock down browser `Content-Security-Policy` so client devices can **never** connect directly to `fitwizard-3d-assets.pages.dev`, enable `/api/*` in `vite preview`, and update Workbox `CacheFirst` matching.

### Proposed Changes in Phase 2

#### [MODIFY] `vercel.json`
- Add rewrite rule **above** `"/api/(.*)"`:
  ```json
  {
      "source": "/api/exercise-3d/(.*)",
      "destination": "/api/exercise-3d?path=$1"
  }
  ```
- Remove `https://fitwizard-3d-assets.pages.dev` from `Content-Security-Policy` `img-src` and `connect-src` (`'self'` covers `/api/exercise-3d/*` on web).

#### [MODIFY] `src/features/exercise-3d/__tests__/csp.test.ts`
- Update test assertions to enforce that `https://fitwizard-3d-assets.pages.dev` and `*.pages.dev` are **absent** from `connect-src`, `img-src`, `script-src`, and the entire browser CSP header.

#### [MODIFY] `vite.config.ts`
- Extract shared middleware helper in `devApiPlugin` so **both** `configureServer` (`npm run dev`) and `configurePreviewServer` (`npm run preview` & Playwright E2E) mount `createDevApiRouter` and forward `end(body)` binary buffers.
- Update Workbox `exercise-3d-assets` `runtimeCaching` `urlPattern` from `url.pathname.startsWith('/v2-f28f0b3/')` to:
  ```ts
  urlPattern: ({ url }) =>
    url.pathname.startsWith('/api/exercise-3d/v2-f28f0b3/') ||
    url.pathname.startsWith('/v2-f28f0b3/'),
  ```

#### [MODIFY] `.env.example`
- Update the 3D comments to clarify that `VITE_FEATURE_3D_EXERCISES=true` automatically uses the first-party `/api/exercise-3d/v2-f28f0b3` privacy proxy (`VITE_EXERCISE_3D_BASE_URL` is optional and only needed for custom local `npm run serve:3d-data` overrides), and document optional server-only `EXERCISE_3D_UPSTREAM_URL`.

### Phase 2 Checklist
- [x] **2.1** Add `/api/exercise-3d/(.*)` rewrite and remove `https://fitwizard-3d-assets.pages.dev` from CSP in `vercel.json`.
- [x] **2.2** Update `src/features/exercise-3d/__tests__/csp.test.ts` to assert external Pages host absence.
- [x] **2.3** Update `vite.config.ts` (`configureServer` + `configurePreviewServer` binary `end(body)` + Workbox `urlPattern`) and `.env.example`.
- [x] **2.4 (Phase 2 Exit Gate — MUST PASS BEFORE PHASE 3)** Verify `vercel.json` CSP tests and full TypeScript compilation:
  ```sh
  npm run typecheck && npx vitest run src/features/exercise-3d/__tests__/csp.test.ts scripts/devApi.test.ts
  ```

---

## Phase 3: Frictionless 1-Tap 3D Playback — Clean 3D Canvas & Zero IP Popup

**Objective:** Default `getExercise3DBaseUrl()` to the first-party privacy proxy (seamlessly auto-upgrading any existing `fitwizard-3d-assets.pages.dev` env value), delete `Exercise3DNoticeGate.tsx` and `noticeConsent.ts`, and render the clean 3D canvas in 1 tap across `/exercises`, `/exercises/3d`, `/plan`, and `/workout`.

### Proposed Changes in Phase 3

#### [MODIFY] `src/lib/featureFlags.ts` & `src/lib/featureFlags.test.ts`
- Define `export const DEFAULT_EXERCISE_3D_VERSION = 'v2-f28f0b3';` and helper `resolveFirstPartyExercise3DUrl(version = DEFAULT_EXERCISE_3D_VERSION)`:
  - On Web (`!isNativeApp()`): returns `'/api/exercise-3d/' + version`.
  - On Native Capacitor (`isNativeApp()`): uses `apiUrl('/api/exercise-3d/' + version)` when `VITE_PUBLIC_APP_ORIGIN` is a valid HTTPS URL (or loopback/dev LAN), returning `null` safely if `VITE_PUBLIC_APP_ORIGIN` is unset on native.
- Update `getExercise3DBaseUrl()`:
  - If `VITE_EXERCISE_3D_BASE_URL` is unset/empty → return `resolveFirstPartyExercise3DUrl()` (so turning on `VITE_FEATURE_3D_EXERCISES=true` works out of the box with zero extra config!).
  - If `VITE_EXERCISE_3D_BASE_URL` points to `https://fitwizard-3d-assets.pages.dev/<version>` → **auto-upgrade** to `resolveFirstPartyExercise3DUrl(<version>)` so existing Vercel / GitHub CI variables never leak user IPs directly to Cloudflare!
  - If `VITE_EXERCISE_3D_BASE_URL` starts with `/api/exercise-3d/` → resolve via `apiUrl(...)` (with native `VITE_PUBLIC_APP_ORIGIN` check).
  - Preserve loopback (`http://localhost:8090`), `DEV` private LAN (`http://192.168.x.x:8090`), and custom HTTPS origins (for unit tests like `https://assets.example.com/3d`), while continuing to reject malformed URLs, plain `http://` non-loopback hosts, query strings, and hashes.
- Update `src/lib/featureFlags.test.ts` to cover default first-party resolution, automatic `fitwizard-3d-assets.pages.dev` → `/api/exercise-3d/...` upgrade, native `VITE_PUBLIC_APP_ORIGIN` behavior, loopback/LAN dev URLs, and invalid URL rejection.

#### [DELETE] `src/features/exercise-3d/components/Exercise3DNoticeGate.tsx` & [DELETE] `src/features/exercise-3d/noticeConsent.ts`
- Delete both files completely (no commented-out dead code).

#### [MODIFY] `src/features/exercise-3d/components/Exercise3DSheet.tsx` & `src/features/exercise-library/components/ExerciseLibraryDetailModal.tsx`
- Remove `Exercise3DNoticeGate` imports and wrappers so `Exercise3DLoadBoundary` → `Suspense` → `LazyExercise3DViewer` mounts immediately on opening the 3D sheet or switching to the `3D` tab, with **zero popup and zero extra text on the 3D canvas**.

#### [MODIFY] Component & Surface Tests
- Remove `resetExercise3DNoticeForTests` imports and `"Show 3D guide"` / `"receives your IP address"` gate clicks from:
  - `src/features/exercise-3d/__tests__/Exercise3DSheet.test.tsx` (add assertion proving no IP prompt renders and the viewer loads immediately on open).
  - `src/features/exercise-library/components/__tests__/ExerciseLibraryDetailModal.test.tsx` (assert 0 IP prompt text and immediate 3D viewer mount when clicking `3D` or a muscle badge).
  - `src/pages/Exercise3DBrowse.test.tsx` (assert 0 `fetch` calls while browsing/filtering 680 movements, and immediate viewer dialog on clicking an item).
  - `src/components/plan/WorkoutDayCard.test.tsx`
  - `src/components/logging/__tests__/WorkoutLogger.exercises.test.tsx`

### Phase 3 Checklist
- [x] **3.1** Update `src/lib/featureFlags.ts` and `src/lib/featureFlags.test.ts` for first-party `/api/exercise-3d/v2-f28f0b3` resolution and automatic `fitwizard-3d-assets.pages.dev` upgrade.
- [x] **3.2** Delete `Exercise3DNoticeGate.tsx` and `noticeConsent.ts`, and unwrap `Exercise3DSheet.tsx` and `ExerciseLibraryDetailModal.tsx`.
- [x] **3.3** Update `Exercise3DSheet.test.tsx`, `ExerciseLibraryDetailModal.test.tsx`, `Exercise3DBrowse.test.tsx`, `WorkoutDayCard.test.tsx`, and `WorkoutLogger.exercises.test.tsx`.
- [x] **3.4** Confirm `grep -rn "Exercise3DNoticeGate\|noticeConsent" src` returns 0 matches.
- [x] **3.5 (Phase 3 Exit Gate — MUST PASS BEFORE PHASE 4)** Run all feature-flag and 3D UI test suites:
  ```sh
  npx vitest run src/lib/featureFlags.test.ts src/features/exercise-3d src/features/exercise-library/components/__tests__/ExerciseLibraryDetailModal.test.tsx src/pages/Exercise3DBrowse.test.tsx src/components/plan/WorkoutDayCard.test.tsx src/components/logging/__tests__/WorkoutLogger.exercises.test.tsx
  ```

---

## Phase 4: Clear Data-Retrieval Communication — About Surfaces, 4-Locale Legal Policy & Data Inventory

**Objective:** Establish a crystal-clear, reassuring, and legally accurate communication lane across **Profile → About & Support**, **About FitWizard (`/about`)**, **Legal (`/legal` in `en`, `es`, `de`, `pt`)**, and **Store/Security Docs** (`DATA_INVENTORY.md`, `SECURITY.md`, `privacy-policy.md`, `PRIVACY_FOR_REVIEW.md`).

### Proposed Changes in Phase 4

#### [MODIFY] `src/features/exercise-3d/components/Exercise3DBodySetting.tsx` & `src/features/exercise-3d/__tests__/Exercise3DBodySetting.test.tsx`
- Render a calm, plain-English privacy note right below the `Female` / `Male` body-model row inside `Profile → About & Support`:
  ```tsx
  <div className="space-y-1.5 px-1 py-1">
    <div className="flex min-h-11 items-center justify-between gap-3">
      <span className="text-sm font-medium">{t('exerciseGuide.bodyModelLabel')}</span>
      ...
    </div>
    <p className="text-xs leading-relaxed text-muted-foreground">
      {t('exerciseGuide.privacy3dNote')}
    </p>
  </div>
  ```
- Update `Exercise3DBodySetting.test.tsx` to verify the privacy note renders when 3D is enabled.

#### [MODIFY] `src/pages/About.tsx` & `src/pages/About.test.tsx`
- Import `ShieldCheck` from `lucide-react` and add `{ key: 'data_privacy', icon: ShieldCheck }` to `CREDIT_ITEMS` in `About.tsx` so `/about` explicitly communicates FitWizard's data-retrieval & IP-privacy lane right above the `Legal & Privacy` link:
  - Explains that workout plans run on-device, 3D form guides and catalog syncs route through FitWizard's privacy proxy so external asset storage never receives your IP address, rate limiting uses ephemeral one-way tokens rather than storing raw IPs, and optional external media/tools (`Load demo`, food lookup, analytics, crash reports) only run when you choose them.
- Update `About.test.tsx` to assert the new `about.credits.data_privacy` item renders cleanly with no raw i18n keys.

#### [MODIFY] `src/components/legal/policyData.ts` & `src/components/legal/policyLanguages.test.tsx`
- In `policyData.ts`, change `['legal.privacy.recipients.exercise3d_cdn', 'https://www.cloudflare.com/privacypolicy/']` to `['legal.privacy.recipients.exercise3d_cdn']` (since user devices no longer send requests or IPs to Cloudflare; first-party Vercel hosting is already linked directly above it).
- Update `policyLanguages.test.tsx` so it verifies the updated 3D proxy disclosure and MIT credits (`devteamdrew`) across all 4 locales instead of asserting `'Cloudflare'` as a recipient.

#### [MODIFY] `src/locales/en.json`, `src/locales/es.json`, `src/locales/de.json`, `src/locales/pt.json`
Apply synchronized key updates across all 4 locales (keeping `localeParity.test.ts` 100% green):
- Remove obsolete `exerciseGuide.notice3d` and `exerciseGuide.load3d`.
- Add `exerciseGuide.privacy3dNote`:
  - **EN:** `"3D form guides load through FitWizard's server proxy with no personal or workout data attached—external 3D storage never receives your IP address, and viewed guides cache on your device for offline use."`
- Add `about.credits.data_privacy`:
  - **EN:** `"Privacy-first data retrieval: plan generation runs on your device. Exercise catalog updates and 3D form guides are fetched through FitWizard's server proxy so upstream asset servers never receive your IP address, and our API rate limiter uses ephemeral one-way tokens instead of storing raw IP addresses. Direct external media (such as wger exercise photos or optional Load demo videos) and opt-in tools are detailed in Legal & Privacy."`
- Update `legal.privacy.recipients.exercise3d_cdn`:
  - **EN:** `"3D exercise guides are offered where switched on. Nothing is requested before you open a guide. When you open one, your device requests public motion and rig files through FitWizard's server proxy on Vercel (covered above). Our server fetches the static files from our 3D asset storage without forwarding your IP address, cookies or browser details, and attaches no account or workout data. Downloaded files may be cached on your device for offline use."`
- Update `legal.privacy.retention.ip`:
  - **EN:** `"To limit each address to our per-minute request caps (60 requests a minute, or 180 for cached 3D guide assets), our server functions immediately convert the incoming IP address into an irreversible one-way cryptographic token in memory using a random secret that exists only until that server instance shuts down. Our functions never store, log or write your raw IP address to disk. Vercel's own platform request logs follow Vercel's policy."`
- Provide natural, accurate translations of all four changes in `es.json`, `de.json`, and `pt.json`.

#### [MODIFY] `docs/store/DATA_INVENTORY.md`, `docs/SECURITY.md`, `docs/privacy-policy.md`, & `docs/store/PRIVACY_FOR_REVIEW.md`
- **`DATA_INVENTORY.md`:**
  - Update *Data sent off the device → 3D guide files*: note requests go to FitWizard's `/api/exercise-3d` proxy on Vercel; upstream Cloudflare Pages sees Vercel's server IP only, never the user's IP or user agent.
  - Update *Third parties → Cloudflare*: mark as upstream static asset origin contacted server-to-server by Vercel only (receives no user personal data or user IP).
  - Update *Our own API functions (`/api/*`)*: document ephemeral `HMAC-SHA256` per-instance IP tokenization in `api/_lib/guard.ts` (raw IP is never held in the rate-limit table).
- **`SECURITY.md`:** Document `/api/exercise-3d` in the Vercel functions table, note CSP removal of `fitwizard-3d-assets.pages.dev`, and note `HMAC-SHA256` rate-limit key tokenization.
- **`docs/privacy-policy.md` & `docs/store/PRIVACY_FOR_REVIEW.md`:** Sync English prose for `exercise3d_cdn` and `retention.ip` (plus reviewer evidence notes) so legal review copies match `/legal` word-for-word.

### Phase 4 Checklist
- [x] **4.1** Update `Exercise3DBodySetting.tsx` + `Exercise3DBodySetting.test.tsx` and `About.tsx` + `About.test.tsx`.
- [x] **4.2** Update `policyData.ts` + `policyLanguages.test.tsx` and all 4 locale files (`en.json`, `es.json`, `de.json`, `pt.json`).
- [x] **4.3** Sync `docs/store/DATA_INVENTORY.md`, `docs/SECURITY.md`, `docs/privacy-policy.md`, and `docs/store/PRIVACY_FOR_REVIEW.md`.
- [x] **4.4 (Phase 4 Exit Gate — MUST PASS BEFORE PHASE 5)** Run locale parity, legal policy, About, and 3D setting tests:
  ```sh
  npx vitest run src/components/legal/policyLanguages.test.tsx src/pages/Legal.test.tsx src/pages/About.test.tsx src/features/exercise-3d/__tests__/Exercise3DBodySetting.test.tsx && npm run test:run -- localeParity
  ```

---

## Phase 5: End-to-End Browser Verification & Full Release Quality Gate

**Objective:** Update the 3D Playwright E2E suite to prove zero direct requests ever reach `fitwizard-3d-assets.pages.dev`, zero requests fire before tapping a 3D guide, and 1-tap playback + accessibility contrast pass across Chromium & WebKit; then run every repository quality gate.

### Proposed Changes in Phase 5

#### [MODIFY] `playwright.exercise3d.config.ts`
- Remove hardcoded external `VITE_EXERCISE_3D_BASE_URL: 'https://fitwizard-3d-assets.pages.dev/v2-f28f0b3'` from `webServer.env` (leaving `VITE_FEATURE_3D_EXERCISES: 'true'`, so the build exercises the default first-party `/api/exercise-3d/v2-f28f0b3` proxy served by `vite preview`!).

#### [MODIFY] `playwright/exercise-3d.smoke.spec.ts`
- Track **both**:
  1. `proxyRequests`: URLs matching `/api/exercise-3d/v2-f28f0b3/`
  2. `externalCdnRequests`: any request whose host is `fitwizard-3d-assets.pages.dev`
- Assert:
  - `proxyRequests` is `[]` before tapping `3D` / `3D Form` / `Avoid: <mistake>`.
  - After tapping `3D`, the canvas renders immediately in **1 tap** (no `"Show 3D guide"` button, no `"receives your IP address"` text), `proxyRequests` receives the `-female.bin` request, and `externalCdnRequests` remains **`[]` (zero direct third-party requests)** throughout every test!
  - Update HTTP 503 fallback test to intercept `**/api/exercise-3d/**` with status `503` and verify clean fallback to static exercise instructions.

### Phase 5 Checklist
- [x] **5.1** Update `playwright.exercise3d.config.ts` and `playwright/exercise-3d.smoke.spec.ts`.
- [ ] **5.2** Run `npm run lint` and confirm **0 errors, 0 warnings**.
- [x] **5.3** Run `npm run typecheck` (both browser app and `api/tsconfig.json`) and confirm **0 errors**.
- [x] **5.4** Run full Vitest suite `npm run test:run` and confirm **100% pass**.
- [x] **5.5** Run production build `npm run build` and confirm clean output & Workbox SW generation.
- [ ] **5.6 (Phase 5 Exit Gate — Final Automated Gate)** Run 3D Playwright E2E suite (when network access to upstream bundle is enabled):
  ```sh
  npm run lint && npm run typecheck && npm run test:run && npm run build && npm run test:playwright:3d
  ```

---

## Manual Verification Checklist (Post-Implementation Sign-Off)

1. Start local server with `VITE_FEATURE_3D_EXERCISES=true npm run dev`.
2. Open `/exercises/3d` → tap **90/90 Hip Switches**: confirm the 3D guide plays **immediately** with zero popup and zero overlay text on the canvas.
3. Open DevTools → **Network**:
   - Confirm **0** `/api/exercise-3d/*` calls happen before clicking a 3D guide.
   - Confirm `.bin`, `.json`, and `.jpg` files load from same-origin `/api/exercise-3d/v2-f28f0b3/...` with `Cache-Control: public, max-age=31536000, s-maxage=31536000, immutable` and **0** requests ever contact `fitwizard-3d-assets.pages.dev`.
4. Visit **Profile → About & Support**, `/about`, and `/legal?tab=privacy`: confirm the data-retrieval & IP-privacy explanations read clearly and consistently.
