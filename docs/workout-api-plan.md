# Workout API plan

Keep exercise browsing and plan generation usable without vendor credentials. Search the device catalog first, refresh it from wger, and reserve API Ninjas for optional suggestions.

## Scope

- Cover the library, server credentials, catalog refresh, request handling and teammate setup.
- Leave the training algorithm, third-party plan imports, billing, deployment settings and `preview_b` unchanged.

## Action items

- [x] Trace browser, native and server calls from `origin/preview_b` at `03c27d6`. Review vendor terms.
- [x] Document setup, rotation and troubleshooting in the [API reference](API_REFERENCE.md#workout-browsing-and-keys).
- [x] Share server credentials, refuse authenticated redirects and guard local development routes.
- [x] Limit search inputs. Separate disabled providers, confirmed misses and failures.
- [x] Restrict wger requests to public exercise pages. Reject partial or duplicate downloads.
- [x] Preserve the guide on snapshot refresh. Fall back to the curated catalog when the snapshot fails.
- [x] Test with no key and simulated vendor responses. Check types, lint, plan generation and production assets for leaked credentials.
- [x] Keep changes on a review branch. Revert commits to roll back. No database migration is needed.

## Open question

- The deployed API Ninjas subscription is unknown. Confirm production and caching rights before enabling it.

## Catalog change

The December refresh adds 208 exercise IDs and retires 107. Favorites for retired IDs may disappear from the list. No saved IDs were rewritten.

## Review findings before implementation

| Area | Finding | Decision |
|---|---|---|
| Security | `wgerEndpoints.ts` accepts arbitrary paths on the allowed hosts. Local Vite bypasses the production guard. | Limit the proxy to exercise pages and align development and deployed guards. |
| Correctness | `apiNinjasExercises.ts` converts every failure to an empty result. `searchCache.ts` then remembers the miss for 45 seconds. | Keep confirmed misses separate from outages. |
| Performance | The existing seven-day device cache, local index, debounce and request coalescing already reduce calls. Missing keys still trigger requests for each distinct query. | Retain those optimizations and pause online suggestions when disabled. |
| Maintenance | The key reader is duplicated. The snapshot script regenerates the whole guide, losing handwritten sections. | Centralize key access and update only generated metadata. |

## Vendor decision

Reviewed December 13, 2026. The wizard combines catalog exercises into plans.

| Source | Decision |
|---|---|
| [wger](https://github.com/wger-project/docs/blob/master/docs/api/api.rst) | Keep public, keyless exercise reads. Preserve per-record author and license information. [Content licenses](https://github.com/wger-project/docs/blob/master/docs/index.rst) require review before redistribution. |
| [API Ninjas](https://api-ninjas.com/pricing) | Keep optional. Only enable with terms that permit the intended use and caching. The Free and Developer tiers exclude storage. |
| [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) | A possible offline exercise source. Review provenance, images and overlap before importing. Exercise data only. |
| [Boostcamp](https://www.boostcamp.app/features/program-library) | Free program browsing for people looking for ready-made plans. No verified redistribution or import rights, so keep it external. |
| [MuscleWiki](https://api.musclewiki.com/faq) | Skip. The free playground does not provide app access. |
