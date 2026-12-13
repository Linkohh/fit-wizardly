# Plan

Keep exercise browsing usable without a vendor account. Search the device catalog first, refresh it safely from public wger data, and reserve API Ninjas for optional extra matches. The wizard assembles plans locally from catalog and curated exercises.

## Scope

- In scope are the exercise library, supporting API routes, shared server credentials, offline catalog refresh and teammate instructions.
- Out of scope are changing the training algorithm, importing third-party programs, purchasing subscriptions, changing deployed secrets or merging into `preview_b`.

## Action items

- [ ] Trace the browser, native, server and snapshot paths on `preview_b` at `03c27d6`. Check vendor permissions and confirm where keys are needed.
- [ ] Document the default keyless path, optional setup, request examples, failure behavior and verification in the API reference.
- [ ] Share the server-only key reader, block redirects on authenticated calls and apply the same API protections during local development.
- [ ] Limit search inputs. Distinguish missing credentials, valid empty results and temporary failures so only confirmed misses enter the negative cache. Avoid repeated lookups on keyless installations.
- [ ] Restrict wger to bounded public exercise pages. Reject incomplete or duplicate downloads and keep the last good catalog usable. Recover from damaged offline assets.
- [ ] Make snapshot refresh preserve team documentation, validate data before writes and cap outbound work.
- [ ] Test keyless and mocked keyed paths, bad inputs, timeouts, cache behavior, failed refreshes and local plan generation. Run lint, types, tests and production build. Inspect built assets for accidental key exposure.
- [ ] Keep the branch separate for review. Roll back by reverting the branch changes. No database migration or new service is required.

## Open questions

- The deployed API Ninjas subscription is unknown. Confirm rights for production use and caching before enabling it. Browsing and generating plans need no API Ninjas key.

## Review findings before implementation

| Area | Finding | Decision |
|---|---|---|
| Security | `wgerEndpoints.ts` accepts arbitrary paths on the allowed hosts. Local Vite bypasses the production guard. | Limit the proxy to exercise pages and align development and deployed guards. |
| Correctness | `apiNinjasExercises.ts` converts every failure to an empty result. `searchCache.ts` then remembers the miss for 45 seconds. | Keep confirmed misses separate from outages. |
| Performance | The existing seven-day device cache, local index, debounce and request coalescing already reduce calls. Missing keys still trigger requests for each distinct query. | Retain those optimizations and pause online suggestions when disabled. |
| Maintenance | The key reader is duplicated. The snapshot script regenerates the whole guide, losing handwritten sections. | Centralize key access and update only generated metadata. |
