# Guided exercises | live handoff

Keep this page open during work. Update rows on start, interruption and verification.
Log changes in UTC with actor, evidence and next action. Use Git history for exact diffs.
Done requires evidence. Review means implemented with checks outstanding. Blocked means a dependency is missing.

**Current state** · Local pilot passed. Next owner Lincoln or designated release reviewer. Review the [handoff and PR draft](handoffs/2026-12-19-exercise-guidance.md) before enabling preview. No production changes.

## Requirements and decisions

- Lincoln approved prioritizing demonstrations, concise steps, expandable detail and this running record. Keep existing selection and workout generation intact. No paid subscription.
- Codex chose on-demand CrossFitOS metadata via Vercel, a 4,000 daily request target and a reviewed ID list. No copying the provider library. Keep wger and local backup usable without credentials.
- Review the feature on `feature/exercise-guided-demonstrations` against `preview_b`. No production changes.

## Checklist

| Stage | Owner | Status (UTC, 19 Dec 2026) | Acceptance and evidence |
|---|---|---|---|
| 1 Prepare | Codex | Done 14:11 | Fresh preview_b f8b496b, npm ci, 262 baseline library/API tests passed |
| 2 Integrate | Codex | Done 14:58 | Shared dev/production endpoint, safe config, expiry, limits, failures and runbook |
| 3 Guide | Codex | Done 14:58 | Accessible playback and fallbacks, concise localized instructions, originals and secondary details |
| 4 Verify | Codex | Done 14:58 | Lint, types, build, Vitest, browser checks, screenshots and regressions |
| 5 Enable live | Key owner + reviewer | Local passed 14:58 | Configure private key, inspect clips and licenses, verify usage, exact matches and deployed playback |
| 6 Handoff | Codex | Done 14:58 | Record evidence, limitations, rollback and PR notes |
| 7 Release | Lincoln | Pending | Review changes, decide merge and deployment |

## Activity and next action

- 14:11 Codex preserved the pre-existing untracked AGENTS.md in /private/tmp/fit-guidance-4a7307ce/ before checkout. The branch supplies a tracked copy. No key found. Next implement API with fixtures and record configuration.

- 14:14 Codex added the optional API. 63 API/dev tests and both TS projects passed. Four provider page matches out of 986 bundled records, zero signed clips visually checked. Next build the details view.

## Provider runbook

1. Key owner signs in at [CrossFitOS](https://crossfitos.com/developers), creates a dedicated free key, and sets CROSSFITOS_API_KEY in ignored .env.local or the Vercel server environment for the intended deployment. Restart Vite or redeploy after changing it. Never put it in VITE_ variables, commits, logs or screenshots.
2. Verify GET /api/exercise-demo?id=wger:1551 in the local app. Expect 200 with signed MP4, expiry and attribution. Missing key, cooldown, exhausted budget or rejected data yields 204. Bad ID gives 400, guard limits give 429, network failure gives 503. Existing visuals remain available. Never log signed URLs.
3. Compare movement, equipment and variation before expanding src/lib/exerciseDemo.ts. Check [bench press](https://crossfitos.com/exercises/bench-press/), [push-up](https://crossfitos.com/exercises/push-up), [jumping jacks](https://crossfitos.com/exercises/jumping-jacks) and [mountain climbers](https://crossfitos.com/exercises/mountain-climbers). Skip kettlebell goblet squat for dumbbell wger:203. Preserve visible CC BY-SA 4.0 credit. No bulk downloads.
4. Check the provider dashboard or authenticated GET /api/v1/usage daily after enabling. API limits 60/min and 5,000/day UTC. Media limits 1,200/min and 50,000/day including range requests. Cache per instance until one minute before expiry, private browser cache up to one hour. Local reservations and provider remaining counts aim to stop at 4,000. Multiple cold starts can overshoot. Disable the key and investigate if exceeded.
5. To roll back media, unset the key and restart/redeploy. Revoke the key for immediate invalidation of existing links. For full rollback revert the feature commits in reverse order. No database changes.

## Local verification log

- 14:33 Codex verified 331 targeted checks and captured phone and desktop layouts. Five localized three-step guides. All other records use supplied steps or formatted source prose.
- 14:36 Lincoln saved the key. Codex corrected the line break and verified Git ignores it.
- 14:54 CrossFitOS authenticated with HTTP 200. Codex corrected the live data envelope and matching test fixtures after the initial integration returned 204. Next verify all four videos.

- 14:56 Codex confirmed four live clips reached nonzero playback time in Chrome and checked screenshots. Moved the existing source assertion behind the new disclosure.
- 14:58 Codex verified npm run lint (zero errors, four unrelated warnings), npm run typecheck, npm run build, npm run test:run -- --maxWorkers=4 (1,766 passed). Chrome passed 12 contrast and 3 smoke tests, two local screenshot checks and four live playback checks. Credentials absent from the inspected browser bundle.

## Coverage and continuation checklist

- [x] Four mapped records among 986 bundled entries (0.41%). wger:73 bench press, 320 jumping jacks, 996 mountain climbers, 1551 push-up. Manual mapping only. No fuzzy substitution.
- [x] Those four plus 203 dumbbell goblet squat have short guides, mistakes and tips in en/es/de/pt. Other entries keep source text broken into lists or paragraphs. Backup records retain supplied steps. Missing data gets an explicit empty state.
- [x] Detail open → approved ID → same-origin API → signed clip and visible credit → frame pair on video error → existing image/anatomy/placeholder. Cards make no demo API calls.
- [ ] Release reviewer configures preview only after approval. Exercise all four with deployed CSP, then disable the key to verify fallback. Record deployment, date and evidence here.
- [ ] Check iPhone Safari, Android WebView and assistive technology. Confirm pause, replay, reduced motion, favorite, related navigation and focus return.
- [ ] For each expansion log the ID, source, reviewer, equipment, motion, license and test evidence. Keep text available if playback fails. Recheck mappings on catalog refresh.
