# API Reference

> **Rewritten on Lane F Day 5 (2026-11-23).** The Express API in `server/` (`/plans`, `/health`) was retired (roadmap 1.7, decision D1). Plans and all other user data go straight to Supabase from the client, protected by row-level security. See `docs/SUPABASE_MIGRATIONS.md` and `docs/SECURITY.md`.

FitWizard has two kinds of server code:

| Kind | Where | What |
|---|---|---|
| Vercel functions | `api/` | Exercise search (API Ninjas), motivation quotes, wger catalog proxy. Public, no sign-in |
| Supabase Edge Function | `supabase/functions/delete-account/` | Account deletion (contract #4). See its `README.md` |

Everything else (plans, workout logs, nutrition, measurements and so on) is read and written with the Supabase client (`src/lib/supabase.ts`, `src/lib/plans/supabasePlansRepo.ts`, `src/lib/sync/`).

---

## Workout browsing and keys

Start with `npm run dev` and open `/exercises`. Leave `API_NINJAS_API_KEY` blank for the default setup.

| Task | Data path | Vendor credential |
|---|---|---|
| Browse, filter and search | `ExerciseLibraryPage` searches device data and custom exercises. [The catalog service](../src/features/exercise-library/service.ts) checks IndexedDB, then the [bundled snapshot and curated library](../src/features/exercise-library/bundledCatalog.ts). | None |
| Refresh the catalog | [`wgerCatalogClient.ts`](../src/features/exercise-library/wgerCatalogClient.ts) → `/api/proxy-wger` → [public wger exercise pages](https://github.com/wger-project/docs/blob/master/docs/api/api.rst). The server forwards pagination only. Images load directly from wger. | None |
| Generate a workout | The wizard uses the local planner and `exerciseRepository.ts`. Signed-in plan storage uses Supabase separately. | No exercise API key |
| Show extra suggestions | `useLiveTopUp` → `searchCache` → `/api/exercise-search-ninjas` → [API Ninjas Exercises](https://api-ninjas.com/api/exercises). Only the search text goes to the vendor from this UI. | Optional server key |
| Get a quote | `/api/motivation-quote` asks API Ninjas for a category. Bundled quotes work offline. | Same optional key |

### Enable or rotate the optional key

1. Check [API Ninjas usage rights](https://api-ninjas.com/pricing). The app caches search results in memory and stores a daily quote. The Free and Developer tiers exclude caching. Free also excludes commercial use. Leave the key unset unless your agreement covers the intended use and storage.
2. Set `API_NINJAS_API_KEY` in ignored `.env.local` for development, or in the appropriate Vercel environment for a deployment. Give reviewers their own development credentials through a secret manager. Keep keys out of client code, `VITE_*`, URLs, screenshots and Git.
3. Restart Vite or redeploy the affected environment. [The server client](../src/lib/services/api/apiNinjas.server.ts) reads the key and sends it in `X-Api-Key` to two fixed HTTPS endpoints. It refuses redirects. The browser and native app never send a vendor key.
4. Verify with `GET /api/exercise-search-ninjas?name=bench+press` on the app origin. Check the response table below. When rotating, check both search and quotes before revoking the old credential. Remove the key and restart or redeploy to disable both.

### Verify or update the catalog

- Search for a common exercise with five or more matches. No online suggestion request should appear. With no other filters, a query of at least three characters and fewer than five matches including custom exercises can trigger a request after 400 ms. Suggestions never enter the generated plan.
- A successful live catalog is fresh for seven days on the device. Stale data remains usable during refresh. A failed refresh keeps the current list. Use **Data source** on the library page to check status or retry.
- Refresh the offline bundle before releases with `npm run sync:exercise-library`. Review changed IDs, author and license metadata, the generated filename, and the [snapshot report](exercise-library-wger.md). The sync checks page totals, IDs and the report template before publishing. A snapshot version change also invalidates the device cache.
- Run `npm run test:run -- api/ scripts/ src/features/exercise-library src/lib/services src/lib/motivation`. These tests use fixtures and require no real credentials.

## Calling the Vercel functions

Keep public handlers in `api/*.ts`, shared helpers in `api/_lib/` and tests in `api/_tests/`. [Vercel excludes underscore-prefixed directories from routing](https://vercel.com/docs/functions/configuring-functions/advanced-configuration). Use `.js` extensions for relative imports throughout the Node dependency tree. Run `npm run typecheck` before pushing. CI checks the browser app and [Node functions](../api/tsconfig.json) separately because [Vercel's Node runtime](https://vercel.com/docs/functions/runtimes/node-js) does not support TypeScript project references.

- **Web:** call the path as-is (`/api/...`); it resolves against the page origin.
- **Native (Capacitor):** wrap the path in `apiUrl()` from `src/lib/apiBase.ts` (contract #6). It prefixes `VITE_PUBLIC_APP_ORIGIN`, because the WebView origin has no `/api`.
- **Local dev:** `npm run dev` serves the same paths from the Vite dev server (`vite.config.ts`, `devApiPlugin`), running the very same handlers as production (`src/lib/.../*Endpoint*.ts`, `wgerEndpoints.ts`), so timeouts, cache headers and error bodies match. The [Vite adapter](../scripts/devApi.ts) applies the shared guard per route, using the local socket address for rate limits. Use localhost or an IP address for the development host.

## Shared guard (`api/_lib/guard.ts`)

Every function calls `createApiGuard()` first.

| Check | Behaviour |
|---|---|
| CORS | Origins allowed: the site's own (the `Origin` matches the request's `Host` over HTTPS), `ALLOWED_ORIGINS` (comma-separated), the deployment's own Vercel URLs, and the native origins `capacitor://localhost` and `https://localhost`. Any other `Origin` gets `403 ORIGIN_NOT_ALLOWED`. Requests with no `Origin` are allowed |
| Methods | `GET` and `OPTIONS` (preflight answers `204`), plus `HEAD` on `/api/exercise-3d`. Anything else gets `405 METHOD_NOT_ALLOWED` |
| Rate limit | 60 requests per minute per client (180 on `/api/exercise-3d`), in memory, per function instance (best-effort). Keyed by a one-way token, never the IP itself. Over the limit: `429 RATE_LIMITED` with `Retry-After` |

Guard errors use `{ "error": string, "code": string }`. Handler errors use `{ "error": string }`.

## Endpoints

### `GET /api/exercise-search-ninjas`

Supply `name` and optionally `type`, `muscle`, `difficulty` and `equipments`. Each field may appear once and contain up to 200 characters. For example, request `GET /api/exercise-search-ninjas?name=row&muscle=middle_back` on the app origin. Responses are private and marked `no-store`.

| Status and body | Meaning | Client behavior |
|---|---|---|
| `200 { "results": [...] }` | Up to five normalized exercises | Reuse matches for ten minutes in memory |
| `200 { "results": [] }` | Vendor confirmed zero matches | Remember only this query for 45 seconds |
| `200 { "enabled": false, "results": [] }` | Server has no key | Pause all online suggestions in this app session for ten minutes, or reload to recheck |
| `400` | Missing or blank name, repeated or oversized field | Correct the input |
| `502` or `504` | Provider or response error, or five-second timeout | Keep local results and allow a retry without caching a miss |

Identical searches in progress share one request. Guard errors above also leave the local catalog available. See [search handler](../src/lib/services/api/apiNinjasExerciseEndpoint.ts) and [search policy](../src/lib/services/api/exerciseSearchPolicy.ts).

### `GET /api/motivation-quote`

Returns one motivation quote from API Ninjas. `200 { "quote": RemoteMotivationQuote | null }`; `null` when the key is missing or the upstream fails, and the app then shows a bundled quote. A real quote is sent with `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`; a `null` is never cached. Source: `src/lib/motivation/motivationQuoteEndpoint.ts`.

### `GET /api/exercise-3d/<version>/<file>`

One 3D guide file (`clips/*.bin`, `rigs/*`, `equipment/*`, `skins/*.jpg`, `manifest.json`), fetched server to server from the static file host. `vercel.json` rewrites the path to `?path=`. `200` replies carry `Cache-Control: public, max-age=31536000, s-maxage=31536000, immutable`. Errors use `{ error, code }` and are never cached: `400 INVALID_ASSET_PATH`, `404 ASSET_NOT_FOUND`, `502 UPSTREAM_ERROR` or `ASSET_TOO_LARGE` (over 4 MB), `504 UPSTREAM_TIMEOUT`. Source: `src/lib/services/api/exercise3dEndpoints.ts`.

### `GET /api/proxy-wger?url=<https://wger.de/...>`

Accepts a single encoded HTTPS URL for `/api/v2/exerciseinfo/` on `wger.de` or `www.wger.de`. Only `limit` (1–100) and `offset` (0–2900) are accepted as optional pagination fields. To fetch the first page, request `GET /api/proxy-wger?url=https%3A%2F%2Fwger.de%2Fapi%2Fv2%2Fexerciseinfo%2F%3Flimit%3D100`.

| Status | When |
|---|---|
| `200` | The upstream JSON, unchanged |
| `400` | Missing, repeated or malformed URL, or invalid pagination |
| `403` | Disallowed origin, path, credentials or fragment |
| upstream status | wger answered with an error: `{ "error": "Wger API returned HTTP <status>" }` |
| `502` | The upstream request failed (redirects are refused). Generic body, no details |
| `504` | wger did not answer within 8 seconds |

Success is sent with `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800`; errors are never cached. The client uses it for the full catalog sync, which needs the complete records. There is deliberately no wger *search* route: wger's list endpoints ignore every text-search parameter (`search`, `name__search`, `name__icontains` return the unfiltered catalog; only an exact `name=` filter works) and the old `exercise/search/` route answers 404 (checked against the live API, 2026-12-02). The app searches the downloaded catalog locally instead. Source: `src/lib/services/api/wgerEndpoints.ts`, entry point `api/proxy-wger.ts`.

## Delete account (Supabase Edge Function)

`POST {VITE_SUPABASE_URL}/functions/v1/delete-account` with the user's bearer token. `204` on success, `401` without a valid session, `500 { "error": "Deletion failed" }` otherwise. Full contract in `docs/project/CONTRACTS.md` (#4); deploy steps in `supabase/functions/delete-account/README.md`. The client wrapper is `src/lib/account/deleteAccount.ts`.
