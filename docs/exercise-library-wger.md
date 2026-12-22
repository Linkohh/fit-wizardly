# wger Exercise Library Integration Report

Last generated: 2026-12-13T17:22:57.265Z

For setup and troubleshooting, see [Workout browsing and keys](API_REFERENCE.md#workout-browsing-and-keys). The offline snapshot is refreshed with `npm run sync:exercise-library`. The script updates the timestamp above and the three counts under Snapshot summary. Keep those labels intact.

## Endpoint verification
- Public endpoint used at runtime: `GET /api/v2/exerciseinfo/`
- Public verified backup-only endpoints: `GET /api/v2/exerciseimage/`, `GET /api/v2/muscle/`
- Authentication required for read-only exercise content: No
- Runtime source of truth: official public `exerciseinfo` endpoint with pagination
- Exercise records already include image metadata: Yes
- Secondary image endpoint required in v1: No

## Verified live wrapper shape
- `count`
- `next`
- `previous`
- `results`

## Verified `exerciseinfo` fields in use
- `id`, `uuid`
- `category`
- `muscles`
- `muscles_secondary`
- `equipment`
- `license`, `license_author`
- `images`
- `translations`
- `total_authors_history`

## Normalized internal model
- `id = "wger:{id}"`
- `source = "wger"`
- `sourceId`, `sourceUuid`, `slug`
- `name`, `description`
- `aliases`, `localizedContent`
- `category = { id, name, slug }`
- `primaryMuscles`, `secondaryMuscles`
- `equipment`
- `imageUrl`, `imageUrls`
- `licenseInfo`
- `searchText`
- `lastSyncedAt`

## Snapshot summary
- Normalized record count: 986
- Records with at least one image: 290
- Records without an image: 696

## Integration flow
1. Boot from the device catalog cache (IndexedDB `fitwizard-cache`, see `catalogCache.ts`) when it is valid
2. Fall back to the bundled normalized wger snapshot when cache is unavailable
3. Fall back to the adapted curated local dataset when snapshot is unavailable
4. Start a background live sync only after the UI is already usable
5. Promote live data only after pagination, normalization, and minimum-record validation succeed

## Boot sequence
1. Device catalog cache in IndexedDB (versioned, validated per record; fresh for 7 days, then shown while it refreshes)
2. Bundled normalized wger snapshot
3. Adapted current curated local dataset
4. Background live sync after UI is already usable

## Risk notes
- Licensing risk: exercise text and images must be reviewed per-record before commercial or closed-source launch
- Schema drift risk: live sync is rejected when required fields or pagination shape are invalid
- Missing-image risk: cards keep their media area and render the fallback heartbeat hero instead
- Uptime risk: the library is local-first and does not require the live API to render

## Licensing note
- wger application code is AGPL
- exercise content licensing is separate and must be reviewed per record metadata
- this integration retains `licenseInfo` on normalized records
- using the public API from a separate app does not, by itself, require this app's codebase to be open sourced

## Device catalog cache
- Written after every successful live sync; read first on boot. A fresh entry (under 7 days) means no snapshot download and no live crawl.
- An older entry is shown immediately and refreshed in the background.
- Entries carry a schema version and the bundled snapshot version. Any mismatch, corruption, a timestamp in the future, or fewer than 200 valid records discards the entry and boot falls back to the snapshot.
- Reads give up after 1.5 s so a hung IndexedDB cannot block the app. Nothing here ever throws.
- `resetExerciseCatalogCache()` in `service.ts` clears it and rebuilds when the user selects **Refresh exercise data** in Profile.
- localStorage still holds only small metadata (`last-known-good:v2`, failure cooldown).

## Content-hashed data files
- `public/exercise-data/wger-snapshot.<hash>.json` and `legacy-exercises.<hash>.json` are named after a hash of their content and stored as compact JSON.
- `src/features/exercise-library/snapshotVersion.ts` is generated and holds the current names. The service, the legacy loader and the device cache version all read it, so nothing hard-codes a file name.
- `npm run sync:exercise-library` regenerates the snapshot and the version file. `npm run exercise-data:hash` re-hashes the files already on disk (use it after editing the legacy file by hand).
- Because a changed file always gets a new name, the service worker serves them cache-first and `vercel.json` marks them `immutable`. A new snapshot also changes the device cache version, so old caches are discarded automatically.
- `snapshotVersion.test.ts` fails if the names and the content on disk disagree.

## Search
- `recordSearch.ts` ranks catalog matches: exact name, name prefix, word start, exact or prefix alias, then per-word matches. Several words must all match. Accents are ignored, and localized names and aliases (en, es, de, pt) count. When fewer than 5 strict matches exist, a typo pass adds near matches below them.
- The search index is built once per catalog (memoized on the `records` array), not per keystroke.
- The library calls `useLiveTopUp`. The separate `searchPrimary` helper uses the same three-character and five-match thresholds in `exerciseSearchPolicy.ts`. When the helper has some matches it waits up to 1.2 seconds for extras. The page always shows local results immediately.
- `searchCache.ts` coalesces identical lookups. It remembers matches for ten minutes and confirmed misses for 45 seconds. Missing credentials pause online suggestions for ten minutes. Timeouts, HTTP failures and malformed responses are retryable on the next search. See the [API reference](API_REFERENCE.md#workout-browsing-and-keys) for credentials and caching rights.

## Library page (`/exercises`)
- One search box that works as you type (the list may lag one frame behind on slow phones) and keeps focus. It uses the ranked search above.
- Up front: search, muscle, equipment, and two toggles, Favorites and Fits my setup. Category sits behind "More filters". Clear appears only while something is filtered.
- "Fits my setup" appears only when the user chose muscles or gear other than the wizard's preset bodyweight in the wizard.
- Order with no search: favorites, then exercises that fit the setup, then the rest. Favorites are ordered from a snapshot, so tapping a heart does not move the card. With a search: relevance first, and favorites or setup matches only break ties.
- The first page is 12 cards, then "Show more exercises". `catalogView.ts` holds the ordering and filtering as pure functions.
- With a text search of at least three characters that finds fewer than five local matches including custom exercises (and no other filter), results from the live source appear in a quiet "Also found online" list after a 400 ms pause (`useLiveTopUp.ts`). They are not clickable because they have no library record.
- Where the catalog came from (source, stale, last sync, refresh button) is a collapsed "Data source" footer.
- All text is under `exercises.library.*` in the four locale files.

## Planner catalog and the swap modal
- `exerciseRepository.ts` adapts library records into planner exercises. It rebuilds only when the records (or the curated list) change, not for status-only library updates such as refreshing or an error.
- A wger exercise that also exists in the curated list (same name) keeps its wger data and gains the curated difficulty, steps, variations and contraindications where it had none. Contraindications are only ever added from curated data, never guessed. Only about 75 exercises have a twin today, so most wger exercises still have no contraindication data.
- `exerciseAdapter.ts` keeps translated names in `localizedNames`. `getExerciseDisplayName()` (`src/lib/exerciseDisplay.ts`) picks the user's language with English as the fallback; the swap modal, plan day cards and the workout logger use it.
- `rankSwapCandidates()` (`src/lib/swapCandidates.ts`) ranks replacement exercises. Without a search it considers exercises sharing a main muscle or movement pattern, closest first (shared muscles and pattern, then type, category, shared equipment, difficulty). With a search it matches any exercise by text first, then closeness. It ranks before applying the limit and lists duplicates by name once.
- Equipment rule, the same as the generator and suggestions: every piece of equipment must be available, and bodyweight always is.
- The modal shows the 6 best first, with "Browse all alternatives" (up to 40), a loading message while the catalog loads, and an error message only when no list could be loaded at all.

## Live sync and API tier
- The catalog sync accepts at most 30 pages of 100 exercises and requires stable totals, distinct IDs and at least 200 validated records before replacing the current catalog. It fetches page 1, then the remaining pages three at a time by offset (the step comes from the `offset` in wger's own next link, else 100), and puts them back in order. A page that fails gets one retry; if it still fails the whole sync fails, so a partial catalog is never used. The first page is not retried.
- When the result arrives, records whose content is unchanged keep their existing objects (the sync timestamp is ignored in the comparison), and if nothing changed the very same list is kept. The swap happens when the browser is idle (`requestIdleCallback`, with a 2 s timeout; immediate on Safari). Cards and memoized lists therefore do not re-render or jump after a background refresh.
- The catalog sync uses `/api/proxy-wger`, which runs the same code on Vercel and in the Vite dev server (`wgerEndpoints.ts`). Live search no longer touches wger: its list endpoints ignore text-search parameters (verified against the live API: `search`, `name__search` and `name__icontains` all return the unfiltered catalog, and `exercise/search/` is 404), so a query like `calf` and a query like `zzzzqqqq` returned the same first exercises.
- A full catalog page (`exerciseinfo?limit=100`) measured about 1.07 MB on a real Vercel deployment, well under the 4.5 MB function response limit.

## Settings, images and what was left out
- **Refresh exercise data** (Profile, in the Details card): clears the saved exercise list and downloads it again (`resetExerciseCatalogCache()`). It does not touch the user's own exercises, favorites or workouts. It is disabled offline, because clearing the saved list with no way to refill it would leave only the built-in copy. Strings are under `profile.exercise_data.*`.
- **Photos** use `loading="lazy"` and `decoding="async"`. Their frame has a fixed height, so no `width`/`height` attributes are needed to prevent layout shift.
- **Preconnect** to the photo host is added only while the library page is open (`usePreconnect.ts`), not in `index.html`, so opening any other screen still contacts no third party.
- **Not done on purpose: a service-worker cache for wger photos.** Cross-origin `<img>` responses are opaque, and browsers charge each one a large amount of storage quota (Chrome pads them to several MB each), so even a modest cache could exhaust storage. Avoiding that needs CORS-enabled images (`crossOrigin="anonymous"`), which only works if wger's image host sends CORS headers. That could not be verified from the sandbox, and a wrong guess would break every photo. Check the header on a real response before trying it.
- The search index is built when the catalog arrives, during idle time, so the first keystroke is not slower than the rest.
