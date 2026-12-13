# Workout API update · December 13, 2026

Target `preview_b` from `LO/refine-workout-api`, based on `03c27d6`. [PR #109](https://github.com/Linkohh/fit-wizardly/pull/109) records checks, merge and branch retention.

[Provider comparison](workout-api-plan.md) · [API and credentials guide](API_REFERENCE.md#workout-browsing-and-keys)

## Findings and changes

| Finding | Change | Commit |
|---|---|---|
| Search failures looked like zero results and stayed cached for 45 seconds. Missing credentials triggered repeated requests. | Retry failures on the next query. Pause extra lookups for ten minutes when disabled. Count custom exercises toward the five-match threshold. | `e4dff3c` |
| Both API Ninjas integrations read credentials separately. Local development bypassed production checks. | Use one server client, refuse redirects and apply the shared guard locally. Restrict wger to public exercise pages with bounded pagination. | `e4dff3c`, `efce41e` |
| A partial sync could replace good data. Regeneration erased handwritten instructions. | Check counts, IDs and pagination, fall back on damaged assets and update only generated report fields. Separate downloads from device state. | `07d08cb`, `33179c9` |
| The bundled catalog dated from March. | Refresh from 885 to 986 unique exercises, including 290 with images. The 208 additions and 107 retirements preserve all retained UUIDs. Some old favorites may no longer appear. Saved IDs were left intact. | `d71fa67` |
| Search privacy text misstated what wger receives. Bright anatomy highlights obscured headings. | Correct English and Spanish disclosures and add a dark backing to detail text. Check contrast against rendered pixels. | `66288c7`, `c9116e3` |

## Dependency gate

The original lockfile failed `npm audit --audit-level=high` with one critical and two high findings. Commit `408d364` updates `cross-spawn` 7.0.6 → 7.1.2, `ws` 8.21.0 → 8.23.2 and Capacitor CLI 8.6.3 → 8.7.1 so it accepts `tar` 8.1.8. It also restores 26 optional esbuild platform entries for npm 11. No manifest changes or audit exclusions. The repeat audit found zero high or critical, 18 moderate and four low.

## Deployment

Vercel reported TypeScript errors despite green CI. Isolate three Node routes, reuse local request types, fix import extensions and move tests under `api/_tests/`. CI checks the [function configuration](../api/tsconfig.json). Type errors cleared at `a822e1c`.

## Local verification

- Node 22 and npm 10 clean install passed. The isolated npm 11 install also passed with scripts disabled.
- All 1,637 Vitest tests passed. App, server and browser test types passed. Lint reported four existing warnings and zero errors.
- Production build passed. None of the 174 files contained the test key marker, server key name or vendor API hostname.
- Live wger refresh passed. API Ninjas used fixtures. Confirm caching rights before enabling credentials. All 45 initial and 27 follow-up checks passed across Chromium, Firefox and WebKit.
- WebKit reproduced a stale onboarding assertion on `03c27d6`. Check the designed 7.4px phone gap with unchanged 2px tolerance. No layout change.

## Rollback

Revert the merge on a new branch from `preview_b` and recheck CI. For catalog-only issues revert `d71fa67` as a unit so the snapshot, version module and report stay aligned. No database or secret migration is required.
