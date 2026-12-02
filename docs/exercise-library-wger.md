# wger Exercise Library Integration Report

Last generated: 2026-03-15T17:08:46.073Z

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
- Normalized record count: 885
- Records with at least one image: 261
- Records without an image: 624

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
- `resetExerciseCatalogCache()` in `service.ts` clears it and rebuilds (for a future "Refresh exercise data" button).
- localStorage still holds only small metadata (`last-known-good:v2`, failure cooldown).

## Content-hashed data files
- `public/exercise-data/wger-snapshot.<hash>.json` and `legacy-exercises.<hash>.json` are named after a hash of their content and stored as compact JSON.
- `src/features/exercise-library/snapshotVersion.ts` is generated and holds the current names. The service, the legacy loader and the device cache version all read it, so nothing hard-codes a file name.
- `npm run sync:exercise-library` regenerates the snapshot and the version file. `npm run exercise-data:hash` re-hashes the files already on disk (use it after editing the legacy file by hand).
- Because a changed file always gets a new name, the service worker serves them cache-first and `vercel.json` marks them `immutable`. A new snapshot also changes the device cache version, so old caches are discarded automatically.
- `snapshotVersion.test.ts` fails if the names and the content on disk disagree.
