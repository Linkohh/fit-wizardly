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

- [x] 50 mapped records among 986 bundled entries (5.07%). Original pilot IDs include wger:73 bench press, 320 jumping jacks, 996 mountain climbers, 1551 push-up. Manual mapping only. No fuzzy substitution.
- [x] The original four plus 203 dumbbell goblet squat have short guides, mistakes and tips in en/es/de/pt. Other entries keep source text broken into lists or paragraphs. Backup records retain supplied steps. Missing data gets an explicit empty state.
- [x] Detail open → approved ID → same-origin API → signed clip and visible credit → frame pair on video error → existing image/anatomy/placeholder. Cards make no demo API calls.
- [ ] Release reviewer configures preview only after approval. Exercise all mapped variants with deployed CSP, then disable the key to verify fallback. Record deployment, date and evidence here.
- [ ] Check iPhone Safari, Android WebView and assistive technology. Confirm pause, replay, reduced motion, favorite, related navigation and focus return.
- [ ] For each future expansion log the ID, source, reviewer, equipment, motion, license and test evidence. Keep text available if playback fails. Recheck mappings on catalog refresh.

## Coverage expansion · 19 December 2026

- 15:14 UTC · Lincoln requested continued implementation. Codex started the next review with four live mappings. Compare provider metadata to the bundled records, inspect playback and log only approved variants. No publishing.
- 15:22 UTC · Codex found 138 candidate pairs using normalized names or slugs. All 24 first-round videos played. Excluded 369 because the clip shows a seated extension without the specified machine. Checking a second group of 24. No provider assets stored in the repo.

- 15:25 UTC · Codex verified 48 new candidates through the local endpoint. Chrome playback advanced and representative frames were visually checked. Excluded 1202 because the lower leg was straight in the clip while the source specifies a bent leg. Both exclusions retain existing visuals.
- 15:25 UTC · All 1,767 Vitest tests, typecheck, production build, three Chrome smoke tests and three live detail checks (Hammer Curls, Bird Dog, Deadlifts) passed. Lint has four existing warnings and no errors. Fixed a malformed provider ID before retesting. Restart Vite after changing the shared ID map.
- Numbered guides now cover 124 English snapshot records. Five are authored and 119 use explicit source lists. Labels before colons become headings. Prose introductions remain visible. Other locales depend on their own source formatting.
- Next reviewer should check remaining candidates individually. Counts refer to this bundled snapshot. No inference from text similarity alone, no deployment and no physical device checks.

### Approved matches as of 15:25 UTC

Codex reviewed these against the CrossFitOS clip and wger metadata. Each ID links to the movement. Equipment is from the source record. A dash means unspecified. All validated responses carried CC BY-SA 4.0 attribution.

| wger | Movement | Equipment |
|---|---|---|
| 73 | [Bench Press](https://crossfitos.com/exercises/bench-press) | Barbell, Bench |
| 152 | [Chin Up](https://crossfitos.com/exercises/chin-ups) | Pull-up Bar |
| 178 | [Deadbug](https://crossfitos.com/exercises/dead-bug) | — |
| 184 | [Deadlifts](https://crossfitos.com/exercises/deadlift) | Barbell |
| 185 | [Decline Bench Press Barbell](https://crossfitos.com/exercises/decline-bench-press-barbell) | Barbell, Bench |
| 189 | [Deficit Deadlift](https://crossfitos.com/exercises/deficit-deadlift) | Barbell |
| 235 | [Flutter Kicks](https://crossfitos.com/exercises/flutter-kicks) | — |
| 257 | [Front Squats](https://crossfitos.com/exercises/front-squat) | Barbell |
| 265 | [Glute Bridge](https://crossfitos.com/exercises/glute-bridge) | — |
| 272 | [Hammer Curls](https://crossfitos.com/exercises/hammer-curl) | Dumbbells |
| 283 | [Hanging Leg Raises](https://crossfitos.com/exercises/hanging-leg-raise) | Pull-up Bar |
| 308 | [Incline Dumbbell Fly](https://crossfitos.com/exercises/incline-dumbbell-fly) | Dumbbells, Incline Bench |
| 320 | [Jumping Jacks](https://crossfitos.com/exercises/jumping-jacks) | — |
| 348 | [Lateral Raises](https://crossfitos.com/exercises/lateral-raise) | Dumbbells |
| 386 | [Diamond push ups](https://crossfitos.com/exercises/diamond-push-ups) | Bodyweight |
| 441 | [Overhead Squat](https://crossfitos.com/exercises/overhead-squat) | — |
| 454 | [Pike Push Ups](https://crossfitos.com/exercises/pike-push-ups) | Bodyweight |
| 456 | [Pistol Squat](https://crossfitos.com/exercises/pistol-squat) | — |
| 501 | [Ring Dips](https://crossfitos.com/exercises/ring-dips) | — |
| 507 | [Romanian Deadlift](https://crossfitos.com/exercises/romanian-deadlift) | Barbell |
| 630 | [Sumo Deadlift](https://crossfitos.com/exercises/sumo-deadlift) | — |
| 636 | [Superman](https://crossfitos.com/exercises/superman) | Gym Mat |
| 713 | [Wall Pushup](https://crossfitos.com/exercises/wall-push-ups) | Bodyweight |
| 909 | [Reverse Nordic Curl](https://crossfitos.com/exercises/reverse-nordic-curl) | — |
| 959 | [TRX Rows](https://crossfitos.com/exercises/trx-row) | Bodyweight |
| 980 | [commando pull-ups](https://crossfitos.com/exercises/commando-pull-up) | Pull-up Bar |
| 983 | [High knees](https://crossfitos.com/exercises/high-knees) | Bodyweight |
| 996 | [Mountain climbers](https://crossfitos.com/exercises/mountain-climbers) | Bodyweight |
| 999 | [Reverse lunges](https://crossfitos.com/exercises/reverse-lunge) | Bodyweight |
| 1003 | [Kettlebell deadlifts](https://crossfitos.com/exercises/kettlebell-deadlift) | Kettlebells |
| 1084 | [Dumbbell Floor Press](https://crossfitos.com/exercises/dumbbell-floor-press) | Dumbbells |
| 1091 | [Plank Shoulder Taps](https://crossfitos.com/exercises/plank-shoulder-tap) | Gym Mat |
| 1198 | [Inverted Rows](https://crossfitos.com/exercises/inverted-row) | Bodyweight |
| 1218 | [knee push-ups](https://crossfitos.com/exercises/knee-push-ups) | Bodyweight |
| 1266 | [TRX Tricep Extension](https://crossfitos.com/exercises/trx-tricep-extension) | — |
| 1370 | [Dumbbell Deadlift](https://crossfitos.com/exercises/dumbbell-deadlift) | Dumbbells |
| 1380 | [Band pull-aparts](https://crossfitos.com/exercises/band-pull-apart) | Resistance Band |
| 1407 | [Cossack squat](https://crossfitos.com/exercises/cossack-squat) | — |
| 1545 | [Archer Pull Up](https://crossfitos.com/exercises/archer-pull-ups) | — |
| 1551 | [Push-Up](https://crossfitos.com/exercises/push-up) | Bodyweight |
| 1554 | [Clap Push-UP](https://crossfitos.com/exercises/clap-push-ups) | Bodyweight |
| 1572 | [Bird Dog](https://crossfitos.com/exercises/bird-dog) | Bodyweight |
| 1612 | [kettlebell sumo deadlift](https://crossfitos.com/exercises/kettlebell-sumo-deadlift) | Kettlebells |
| 1652 | [Dumbbell Romanian Deadlift](https://crossfitos.com/exercises/dumbbell-romanian-deadlift) | Dumbbells |
| 1683 | [Zottman curl](https://crossfitos.com/exercises/zottman-curl) | Dumbbells |
| 1740 | [Single Leg Glute Bridge](https://crossfitos.com/exercises/single-leg-glute-bridge) | Bodyweight |
| 1777 | [Deficit Push ups](https://crossfitos.com/exercises/deficit-push-ups) | Bodyweight |
| 1938 | [Cat-Cow](https://crossfitos.com/exercises/cat-cow) | — |
| 1970 | [Kettlebell sumo high pull](https://crossfitos.com/exercises/kettlebell-sumo-high-pull) | Kettlebells |
| 2689 | [V-Up](https://crossfitos.com/exercises/v-ups) | Bodyweight |

### Remaining name candidates

Unapproved wger IDs including static poses and ambiguous variants. Review individually before mapping.

41, 51, 71, 132, 142, 167, 182, 194, 222, 282, 294, 331, 346, 364, 371, 423, 458, 465, 475, 478, 490, 495, 500, 580, 591, 599, 615, 622, 632, 650, 917, 919, 926, 960, 977, 981, 984, 1001, 1002, 1100, 1104, 1117, 1193, 1239, 1245, 1284, 1289, 1360, 1366, 1373, 1377, 1392, 1408, 1409, 1411, 1414, 1438, 1450, 1452, 1465, 1509, 1523, 1524, 1531, 1593, 1640, 1642, 1650, 1684, 1742, 1747, 1776, 1823, 1842, 1843, 1852, 1872, 1904, 1929, 1947, 2656, 2661, 2674, 2677, 2740, 2747
