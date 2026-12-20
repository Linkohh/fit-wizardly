# Guided exercises | live handoff

Keep this page open during work. Update rows on start, interruption and verification.
Log changes in UTC with actor, evidence and next action. Use Git history for exact diffs.
Done requires evidence. Review means implemented with checks outstanding. Blocked means a dependency is missing.

**Open · 20 December 2026** · Local implementation and automated checks passed at `67c4549`. English instructions cover 940 of 986 entries (95.3%). [46 content decisions](#current-review-queue) and [release checks](#remaining-release-checks) remain. This percentage measures text coverage only. The feature has not been released.

**Media** · 106 entries share 86 videos and 14 share 12 three-angle poses. The other 866 entries use fallbacks. All 120 mapped IDs are unique and present in the bundled catalog. All 86 previously flagged media candidates have a recorded decision.

Only the checkboxes under the current review queue and remaining release checks track open work. Earlier checkpoints preserve the original evidence. See the [handoff and PR draft](handoffs/2026-12-19-exercise-guidance.md).

## Requirements and decisions

- Lincoln approved prioritizing demonstrations, concise steps, expandable detail and this running record. Keep existing selection and workout generation intact. No paid subscription.
- Codex chose on-demand CrossFitOS metadata via Vercel, a 4,000 daily request target and a reviewed ID list. No copying the provider library. Keep wger and local backup usable without credentials.
- Review the feature on `feature/exercise-guided-demonstrations` against `preview_b`. No production changes.

## Checklist

| Stage | Owner | Status | Evidence or exit condition |
|---|---|---|---|
| 1 Prepare | Codex | Complete | Started at preview_b f8b496b. Baseline passed 262 library/API tests. |
| 2 Integrate | Codex | Complete locally | Shared API endpoint, expiry, quota controls, fallback and [provider runbook](#provider-runbook). |
| 3 Guide | Codex and content reviewer | Partial | Numbered steps and player implemented. Resolve the queue below and review technique and translations. |
| 4 Verify | Codex and device reviewer | Partial | 1,816 automated tests and 12 browser checks passed. Physical devices and screen readers remain open. |
| 5 Enable live | Key owner and reviewer | Local only | Local key verified. Preview approval and hosted checks are pending. |
| 6 Handoff | Codex | Complete for local build | Runbook, rollback, source ledger and PR draft recorded. |
| 7 Release | Lincoln | Pending | Review CI, approve merge target and decide whether to publish. |

### Current review queue

**20 December 2026 · local branch only**. Of 986 records, 915 have numbered English guidance (475 source-formatted, 431 English three-step guides, nine localized guides). Another 25 keep concise prose. That leaves **46 decisions**. The app shows 39 English overviews with the original behind a disclosure and seven unavailable messages. These are all still open. Media coverage overlaps text coverage. 120 records have reviewed CrossFitOS media and 866 use fallbacks.

- [ ] **Missing instructions or conflicting names (7)** · 258, 259, 516, 556, 1637, 1717, 2645. Verify cable versus bar equipment, machine setup and source names. For 1637 the high-pulley image and text disagree with the row title and bench tag. Withhold the pulldown cue in English, German and Spanish.
- [ ] **Unconfirmed image variants (4)** · 282, 804, 1022, 1275. Confirm wall support, static sloper grip, the transition to plank, and which way the ankle moves.
- [ ] **General activities and programs (1)** · 1630. Confirm the BLAZE class format with the program owner before adding a sequence.
- [ ] **Climbing loads and grips (4)** · 182, 820, 821, 1216. A climbing reviewer should check grip, support and loading. Edge size or a duration alone cannot establish an appropriate setup.
- [ ] **Advanced holds and transitions (7)** · 711, 1263, 1516, 1742, 2486, 2531, 2775. Confirm assisted entry, exit and prerequisites. Back bridge has conflicting spinal cues. Recovery Bobbing depends on a separate water drill.
- [ ] **Equipment, direction or position (12)** · 545, 688, 1099, 1246, 1381, 1455, 1496, 1575, 1755, 1778, 1905, 1924. Establish the path, support and equipment before authoring. Examples include scissor direction, TRX fly versus rollout and the exact gym80 3008 torso and leg movement.
- [ ] **Technique-sensitive variants (11)** · 1302, 1504, 1908, 1919, 1920, 1921, 1939, 1952, 2536, 2537, 2676. Review bar and shoulder paths, neck loading, loaded stretches, ball placement and isometric joint angles.

#### Remaining release checks

- [ ] **Technique and equipment** · Content reviewer checks authored guidance, including the [17 latest examples](#movement-examples--20-december-2026), advanced movements, attachment 917, muscle tags 1603 and equipment 1638, 1654, 1924 and 1927. Record reviewer, corrections and date.
- [ ] **Translations and attribution** · Review translated wording, fallback language, original credits and media licenses. English summaries do not imply full translations.
- [ ] **Media** · Check remaining candidates against actual motion, equipment and grip. Record source, ID, reviewer, license and playback evidence for each addition. Keep existing fallbacks for unmatched variants and recheck on catalog refresh.
- [ ] **iPhone Safari** · Check reduced motion, playback controls, favorite and related navigation, gallery controls and keyboard focus return on physical hardware.
- [ ] **Android WebView** · Repeat those flows on a physical device. On both platforms throttle the connection, simulate a failed photo and confirm readable steps and a working fallback.
- [ ] **VoiceOver and TalkBack** · Confirm labels, focus order, return to the opening card and a single loading announcement on both platforms.
- [ ] **Preview authorization** · Lincoln or the designated reviewer approves a preview before the key owner configures the server-only key.
- [ ] **Hosted verification** · Record deployment and date. Verify mapped variants under deployed CSP, source credit, signed media, provider usage against the 4,000 daily target and fallback with the preview key disabled. Per-instance limits cannot guarantee a global cap.
- [ ] **Release decision** · Verify CI on the exact proposed head. Record Lincoln’s decision before merge or publication to preview_b. No production changes.

### Audit log

- 13:03 UTC · Codex checked the local implementation at 67c4549 and consolidated overlapping historical checklists. No historical task was marked complete by this reorganization. The seven active content groups are checked against rendered English records by `npm run test:run -- CatalogGuidance`. Release gates require independent evidence. All 25 targeted tests passed across CatalogGuidance, ExerciseGuidance and exercise-demo.test. The 46 unresolved IDs match the rendered catalog. The full test and browser totals above are from the last implementation run.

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

Historical pilot counts. See the [current review queue](#current-review-queue) for the latest figures.

- [x] 98 mapped records among 986 bundled entries (9.94%). Original pilot IDs include wger:73 bench press, 320 jumping jacks, 996 mountain climbers, 1551 push-up. Manual mapping only. No fuzzy substitution.
- [x] Eight exercises (73, 132, 203, 265, 320, 713, 996, 1551) have short guides, mistakes and tips in en/es/de/pt. Other entries keep source text broken into lists or paragraphs. Backup records retain supplied steps. Missing data gets an explicit empty state.
- [x] Detail open → approved ID → same-origin API → signed clip and visible credit → frame pair on video error → existing image/anatomy/placeholder. Cards make no demo API calls.
- Open at that checkpoint · Release reviewer configures preview only after approval. Exercise all mapped variants with deployed CSP, then disable the key to verify fallback. Record deployment, date and evidence here.
- Open at that checkpoint · Check iPhone Safari, Android WebView and assistive technology. Confirm pause, replay, reduced motion, favorite, related navigation and focus return.
- Open at that checkpoint · For each future expansion log the ID, source, reviewer, equipment, motion, license and test evidence. Keep text available if playback fails. Recheck mappings on catalog refresh.

## Coverage expansion · 19 December 2026

- 15:14 UTC · Lincoln requested continued implementation. Codex started the next review with four live mappings. Compare provider metadata to the bundled records, inspect playback and log only approved variants. No publishing.
- 15:22 UTC · Codex found 138 candidate pairs using normalized names or slugs. All 24 first-round videos played. Excluded 369 because the clip shows a seated extension without the specified machine. Checking a second group of 24. No provider assets stored in the repo.

- 15:25 UTC · Codex verified 48 new candidates through the local endpoint. Chrome playback advanced and representative frames were visually checked. Excluded 1202 because the lower leg was straight in the clip while the source specifies a bent leg. Both exclusions retain existing visuals.
- 15:25 UTC · All 1,767 Vitest tests, typecheck, production build, three Chrome smoke tests and three live detail checks (Hammer Curls, Bird Dog, Deadlifts) passed. Lint has four existing warnings and no errors. Fixed a malformed provider ID before retesting. Restart Vite after changing the shared ID map.
- Numbered guides now cover 124 English snapshot records. Five are authored and 119 use explicit source lists. Labels before colons become headings. Prose introductions remain visible. Other locales depend on their own source formatting.
- The subsequent review below closes this queue. Counts refer to this bundled snapshot. No inference from text similarity alone, no deployment and no physical device checks.

### Approved matches as of 16:01 UTC

Codex reviewed these against the CrossFitOS clip and wger metadata. Each ID links to the movement. Equipment is from the source record. A dash means unspecified. All validated responses carried CC BY-SA 4.0 attribution.

| wger | Movement | Equipment |
|---|---|---|
| 73 | [Bench Press](https://crossfitos.com/exercises/bench-press) | Barbell, Bench |
| 132 | [Burpees](https://crossfitos.com/exercises/burpees) | — |
| 152 | [Chin Up](https://crossfitos.com/exercises/chin-ups) | Pull-up Bar |
| 178 | [Deadbug](https://crossfitos.com/exercises/dead-bug) | — |
| 184 | [Deadlifts](https://crossfitos.com/exercises/deadlift) | Barbell |
| 185 | [Decline Bench Press Barbell](https://crossfitos.com/exercises/decline-bench-press-barbell) | Barbell, Bench |
| 189 | [Deficit Deadlift](https://crossfitos.com/exercises/deficit-deadlift) | Barbell |
| 194 | [Dips](https://crossfitos.com/exercises/dips) | Bodyweight |
| 235 | [Flutter Kicks](https://crossfitos.com/exercises/flutter-kicks) | — |
| 257 | [Front Squats](https://crossfitos.com/exercises/front-squat) | Barbell |
| 265 | [Glute Bridge](https://crossfitos.com/exercises/glute-bridge) | — |
| 272 | [Hammer Curls](https://crossfitos.com/exercises/hammer-curl) | Dumbbells |
| 283 | [Hanging Leg Raises](https://crossfitos.com/exercises/hanging-leg-raise) | Pull-up Bar |
| 294 | [Hip Thrust](https://crossfitos.com/exercises/hip-thrust) | Barbell,Bench |
| 308 | [Incline Dumbbell Fly](https://crossfitos.com/exercises/incline-dumbbell-fly) | Dumbbells, Incline Bench |
| 320 | [Jumping Jacks](https://crossfitos.com/exercises/jumping-jacks) | — |
| 331 | [Kettlebell Swings](https://crossfitos.com/exercises/kettlebell-swing) | Kettlebells |
| 348 | [Lateral Raises](https://crossfitos.com/exercises/lateral-raise) | Dumbbells |
| 371 | [Leg Press](https://crossfitos.com/exercises/leg-press) | — |
| 386 | [Diamond push ups](https://crossfitos.com/exercises/diamond-push-ups) | Bodyweight |
| 423 | [Muscle up](https://crossfitos.com/exercises/muscle-ups) | Pull-up Bar |
| 441 | [Overhead Squat](https://crossfitos.com/exercises/overhead-squat) | — |
| 454 | [Pike Push Ups](https://crossfitos.com/exercises/pike-push-ups) | Bodyweight |
| 456 | [Pistol Squat](https://crossfitos.com/exercises/pistol-squat) | — |
| 495 | [Reverse Curl](https://crossfitos.com/exercises/reverse-curl) | Barbell,Dumbbells |
| 501 | [Ring Dips](https://crossfitos.com/exercises/ring-dips) | — |
| 507 | [Romanian Deadlift](https://crossfitos.com/exercises/romanian-deadlift) | Barbell |
| 599 | [Snatch](https://crossfitos.com/exercises/snatch) | Barbell |
| 615 | [Squats](https://crossfitos.com/exercises/squat) | Barbell |
| 630 | [Sumo Deadlift](https://crossfitos.com/exercises/sumo-deadlift) | — |
| 636 | [Superman](https://crossfitos.com/exercises/superman) | Gym Mat |
| 650 | [Thruster](https://crossfitos.com/exercises/thruster) | Barbell |
| 713 | [Wall Pushup](https://crossfitos.com/exercises/wall-push-ups) | Bodyweight |
| 909 | [Reverse Nordic Curl](https://crossfitos.com/exercises/reverse-nordic-curl) | — |
| 959 | [TRX Rows](https://crossfitos.com/exercises/trx-row) | Bodyweight |
| 980 | [commando pull-ups](https://crossfitos.com/exercises/commando-pull-up) | Pull-up Bar |
| 983 | [High knees](https://crossfitos.com/exercises/high-knees) | Bodyweight |
| 984 | [Lunges](https://crossfitos.com/exercises/lunge) | Bodyweight |
| 996 | [Mountain climbers](https://crossfitos.com/exercises/mountain-climbers) | Bodyweight |
| 1651 | [Dumbbell Rear Lunge](https://crossfitos.com/exercises/reverse-lunge) | Two dumbbells. Reassigned from 999 after playback review. |
| 1003 | [Kettlebell deadlifts](https://crossfitos.com/exercises/kettlebell-deadlift) | Kettlebells |
| 1084 | [Dumbbell Floor Press](https://crossfitos.com/exercises/dumbbell-floor-press) | Dumbbells |
| 1091 | [Plank Shoulder Taps](https://crossfitos.com/exercises/plank-shoulder-tap) | Gym Mat |
| 1104 | [Walking](https://crossfitos.com/exercises/walking) | Bodyweight |
| 1117 | [Seated Cable Row](https://crossfitos.com/exercises/seated-cable-row) | Cable Machine |
| 1198 | [Inverted Rows](https://crossfitos.com/exercises/inverted-row) | Bodyweight |
| 1218 | [knee push-ups](https://crossfitos.com/exercises/knee-push-ups) | Bodyweight |
| 1266 | [TRX Tricep Extension](https://crossfitos.com/exercises/trx-tricep-extension) | — |
| 1284 | [Pseudo Planche Push-up](https://crossfitos.com/exercises/pseudo-planche-push-ups) | Bodyweight |
| 1289 | [Seated Dumbbell Curls](https://crossfitos.com/exercises/seated-dumbbell-curl) | Dumbbells |
| 1360 | [Double Kettlebell Clean and Press](https://crossfitos.com/exercises/double-kettlebell-clean-and-press) | Kettlebells |
| 1366 | [Dumbbell Split Squat](https://crossfitos.com/exercises/dumbbell-split-squat) | Dumbbells |
| 1370 | [Dumbbell Deadlift](https://crossfitos.com/exercises/dumbbell-deadlift) | Dumbbells |
| 1377 | [Torso Twist](https://crossfitos.com/exercises/torso-twists) | Bodyweight |
| 1380 | [Band pull-aparts](https://crossfitos.com/exercises/band-pull-apart) | Resistance Band |
| 1407 | [Cossack squat](https://crossfitos.com/exercises/cossack-squat) | — |
| 1409 | [Dragon-flag](https://crossfitos.com/exercises/dragon-flag) | — |
| 1411 | [Heel Touches](https://crossfitos.com/exercises/heel-touches) | Bodyweight |
| 1438 | [Clean](https://crossfitos.com/exercises/clean) | Barbell |
| 1465 | [Spider Curl](https://crossfitos.com/exercises/spider-curl) | Incline Bench |
| 1509 | [Cable Tricep Kickback](https://crossfitos.com/exercises/cable-tricep-kickback) | Cable Machine |
| 1523 | [Sled Push](https://crossfitos.com/exercises/sled-push) | — |
| 1524 | [Battle Ropes](https://crossfitos.com/exercises/battle-ropes) | — |
| 1531 | [Cable Curls](https://crossfitos.com/exercises/cable-curl) | Cable Machine |
| 1545 | [Archer Pull Up](https://crossfitos.com/exercises/archer-pull-ups) | — |
| 1551 | [Push-Up](https://crossfitos.com/exercises/push-up) | Bodyweight |
| 1554 | [Clap Push-UP](https://crossfitos.com/exercises/clap-push-ups) | Bodyweight |
| 1572 | [Bird Dog](https://crossfitos.com/exercises/bird-dog) | Bodyweight |
| 1593 | [Smith Machine Split Squat](https://crossfitos.com/exercises/smith-machine-split-squat) | Barbell |
| 1612 | [kettlebell sumo deadlift](https://crossfitos.com/exercises/kettlebell-sumo-deadlift) | Kettlebells |
| 1640 | [Dumbbell Front Squat](https://crossfitos.com/exercises/dumbbell-front-squat) | Dumbbells |
| 1650 | [Dumbbell Side Bend](https://crossfitos.com/exercises/dumbbell-side-bend) | Dumbbells |
| 1652 | [Dumbbell Romanian Deadlift](https://crossfitos.com/exercises/dumbbell-romanian-deadlift) | Dumbbells |
| 1683 | [Zottman curl](https://crossfitos.com/exercises/zottman-curl) | Dumbbells |
| 1684 | [Dumbbell Thruster](https://crossfitos.com/exercises/dumbbell-thruster) | Dumbbells |
| 1740 | [Single Leg Glute Bridge](https://crossfitos.com/exercises/single-leg-glute-bridge) | Bodyweight |
| 1747 | [Smith machine squat](https://crossfitos.com/exercises/smith-machine-squat) | — |
| 1777 | [Deficit Push ups](https://crossfitos.com/exercises/deficit-push-ups) | Bodyweight |
| 1904 | [Pec Deck](https://crossfitos.com/exercises/pec-deck) | — |
| 1938 | [Cat-Cow](https://crossfitos.com/exercises/cat-cow) | — |
| 1947 | [dumbbell snatch](https://crossfitos.com/exercises/dumbbell-snatch) | Dumbbells |
| 1970 | [Kettlebell sumo high pull](https://crossfitos.com/exercises/kettlebell-sumo-high-pull) | Kettlebells |
| 2661 | [Dumbbell Calf Raise](https://crossfitos.com/exercises/dumbbell-calf-raise) | Dumbbells |
| 2674 | [Captain's Chair Knee Raise](https://crossfitos.com/exercises/captains-chair-knee-raise) | Bodyweight |
| 2689 | [V-Up](https://crossfitos.com/exercises/v-ups) | Bodyweight |
| 2747 | [Rope Climb](https://crossfitos.com/exercises/rope-climb) | — |

## Remaining candidate review · 19 December

- 15:59 UTC · Lincoln requested continuation. Codex began reviewing all 86 open IDs. Separate static poses and ambiguous variants before testing dynamic candidates.

- 16:01 UTC · Codex completed the 86-ID review. 48 selected provider clips advanced in Chrome. Reviewed representative frames against source instructions and equipment. Accepted 36, withheld 12 after playback, withheld 22 from source review and separated 16 static poses. No further candidates in this name-based queue.
- English snapshot coverage is now 224 numbered guides including five authored guides and 219 source lists. Introductory text stays visible before the list and standalone labels are attached to the next action. This is formatting, not independent technique certification.
- Next reviewer can revisit uncertain variants individually, with static pose support tracked separately. Never substitute a mismatched movement.

- 16:04 UTC · Codex verified 1,768 tests, build, typecheck, lint (four existing warnings), Chrome desktop/tablet/mobile smoke and live Burpees, Battle Ropes and Dumbbell Front Squat. Physical devices and deployed preview still outstanding.

### Static poses · original candidates (decisions below)

182, 458, 500, 580, 1001, 1002, 1239, 1245, 1408, 1450, 1452, 1742, 1843, 1852, 1872, 2656

### Withheld movements · keep existing visuals

| wger | Reason |
|---|---|
| 41 | Standing start needs confirmation |
| 51 | Wrist grip orientation unclear |
| 71 | No source technique or equipment |
| 142 | Band instructions conflict with cable |
| 167 | Anchored feet and partner assistance |
| 222 | Staggered stance and rope setup unclear |
| 282 | Wall support differs from free handstand |
| 346 | No source instructions |
| 364 | Resistance setup unclear |
| 465 | EZ bar required |
| 475 | Wide grip and alternate neck path |
| 478 | Dumbbell press needs specific variant |
| 490 | Includes a push-up before rowing |
| 591 | Calves supported on a bench |
| 622 | Machine required |
| 632 | Barbell shown for bodyweight squat |
| 917 | EZ bar versus straight bar |
| 919 | Triangle grip needs confirmation |
| 926 | Machine linkage unclear |
| 960 | Initially held as a duplicate. Later approved using the 331 swing clip. |
| 977 | Bodyweight and rack cues conflict |
| 981 | Box shown for chair instructions |
| 1100 | Swiss ball and medicine ball conflict |
| 1193 | Weighted twist requires load confirmation |
| 1373 | Step down required, avoid jump-down loop |
| 1392 | Bodyweight wide stance variation |
| 1414 | Shoulder pads and platform alignment unclear |
| 1642 | Bench support absent from floor instructions |
| 1776 | Kettlebell shown for dumbbell carry |
| 1823 | Forearm side plank setup |
| 1842 | Banded forearm side plank setup |
| 1929 | Band and machine conflict |
| 2677 | Single-leg isolation unclear |
| 2740 | Roller rope and suspended load unclear |

## Static poses, controls and descriptions

- 16:44 UTC · Lincoln requested continued refinement. Codex opened the 16 static candidates for pose and equipment review. Next check the live response shape, accessibility and fallbacks.

- 18:44 UTC · Codex reviewed all 16 poses against the catalog. The 12 approved holds below use left, center and right WebP images rather than looping clips. GET /api/exercise-demo returns motion still with ordered frames and attribution for these IDs. Repetitions retain clips and playback controls. Bad frames restore the existing visual.

| wger | Pose | Equipment |
|---|---|---|
| 458 | [Plank](https://crossfitos.com/exercises/plank) | Bodyweight |
| 500 | [Reverse Plank](https://crossfitos.com/exercises/reverse-plank) | Bodyweight |
| 1001 | [High plank](https://crossfitos.com/exercises/high-plank) | Bodyweight |
| 1002 | [Child's pose](https://crossfitos.com/exercises/childs-pose) | Bodyweight |
| 1245 | [Front Lever](https://crossfitos.com/exercises/front-lever) | Bodyweight |
| 1408 | [Wall-sit](https://crossfitos.com/exercises/wall-sit) | — |
| 1450 | [Cobra Stretch](https://crossfitos.com/exercises/cobra-stretch) | Bodyweight |
| 1452 | [Knee to Chest Stretch](https://crossfitos.com/exercises/knee-to-chest-stretch) | Bodyweight |
| 1742 | [Back Lever](https://crossfitos.com/exercises/back-lever) | Pull-up Bar |
| 1843 | [Butterfly Stretch](https://crossfitos.com/exercises/butterfly-stretch) | Bodyweight |
| 1872 | [Pigeon Stretch](https://crossfitos.com/exercises/pigeon-stretch) | Bodyweight |
| 2656 | [Happy Baby](https://crossfitos.com/exercises/happy-baby) | — |

- No mapping for 182 (edge versus bar), 580 (raised leg variation), 1239 (missing wall or chair), or 1852 (handles versus floor).
- Push-Up test path: switch to 0.5× or 0.75×, replay, inspect Positions, then return to Video. Verify speed persists. Plank test path: switch through all angles. Reduced motion starts clips paused. Check the source and credit remain accessible.
- 362 numbered guides in the bundled English snapshot include five authored, 219 source lists and 138 command-led descriptions. Qualifiers stay with their action and no step is invented. Source formatting is not an independent review of technique. 624 remaining records keep prose or an empty state.
- 18:46 UTC · Codex passed typecheck, production build, 1,772 Vitest checks and lint (four existing warnings). Chrome passed 17 checks together after retesting transient navigation and image timing failures, including three smoke cases, all twelve pose angle selectors, speed/replay and Arnold Shoulder Press prose. A separate check confirmed both position images decoded. Live provider checks were local and temporary. Physical devices, assistive technology and preview deployment remain open.

## Remaining descriptions · 19 December 2026

- 18:48 UTC · Lincoln requested continued refinement with an exact running checklist. Codex started a record-by-record coverage audit of the 624 English entries without numbered guides. Preserve source wording and separate missing content from descriptive prose.
- 18:48 UTC · Baseline audit of 624 records without numbered guides. 23 blank, 129 with 1–90 characters (including a lone period), 199 with 91–200, 156 with 201–400 and 117 with more than 400 characters. Codex will retain all cues and mark absent content separately.

### Description checklist and next actions

19 December 2026 · 18:52 UTC · Codex compared the bundled wger snapshot 3b62c20f with commit 68633f0. Lincoln requested progress tracking. No manual content review by Lincoln is assumed.

- [x] Reconciled 986 records. 362 existing numbered guides retained, 121 added, 503 still without steps. The 483 guides include 8 authored and 475 formatted from source.
- [x] Added short guides, form tips, common mistakes and expandable original text for Burpees (132), Glute Bridge (265) and Wall Pushup (713) in English, Spanish, German and Portuguese.
- [x] Formatted 118 additional source records. Preserved introductions, labeled phases, warnings, decimals and repetition counts. Recognized lettered and hyphenated lists. Punctuation-only content now shows the localized empty state. English counts do not imply coverage in other languages.
- [x] Verified 1,775 Vitest tests, both TypeScript projects, production build and lint (four existing warnings, zero errors). Three smoke and six temporary Chrome detail checks passed. Verified original text expansion, all three new guides with live video, Dumbbell Scaption, Single-Leg Deadlift with Dumbbell and missing instructions for Dumbbell Lunges Standing.
- Open at that checkpoint · Content reviewer: check new instructions and localized wording, starting with the three authored guides. Record corrections, reviewer and evidence here.
- Open at that checkpoint · Release reviewer: complete the preview, device and accessibility checks above. Deployment remains pending.

Each group below uses wger source IDs. These are the four original groups. The priority, medium and short reviews below supersede these original counts. Review for movement, equipment, source and safety cues before changing content. A concise single action can remain prose. Recount after snapshot changes.

- [x] Investigate 23 blanks and placeholder 205. Six remain open below.

<details>
<summary>Show 24 IDs</summary>

56, 71, 139, 165, 205, 208, 258, 259, 341, 346, 366, 367, 375, 477, 510, 516, 539, 543, 556, 575, 687, 702, 802, 803

</details>

- [x] Triage 44 descriptions over 400 characters. Eleven remain open below.

<details>
<summary>Show 44 IDs</summary>

84, 152, 194, 239, 256, 282, 348, 369, 423, 508, 545, 570, 616, 718, 957, 1080, 1096, 1112, 1113, 1131, 1207, 1261, 1263, 1303, 1307, 1314, 1318, 1320, 1377, 1449, 1474, 1476, 1477, 1511, 1512, 1593, 1702, 1704, 1735, 1747, 1748, 1751, 1947, 2671

</details>

- [x] Triage 117 descriptions of 201–400 characters. See medium review below.

<details>
<summary>Show 117 IDs</summary>

41, 81, 137, 146, 167, 171, 173, 177, 193, 291, 294, 312, 314, 364, 376, 427, 448, 478, 484, 495, 577, 661, 805, 828, 960, 974, 975, 980, 1103, 1109, 1111, 1137, 1141, 1195, 1216, 1234, 1242, 1246, 1260, 1280, 1289, 1296, 1298, 1302, 1324, 1392, 1399, 1407, 1408, 1455, 1479, 1485, 1514, 1529, 1548, 1580, 1582, 1613, 1620, 1621, 1630, 1638, 1639, 1640, 1641, 1642, 1650, 1652, 1654, 1656, 1660, 1668, 1703, 1706, 1732, 1733, 1823, 1832, 1847, 1914, 1927, 1928, 1929, 1931, 1933, 1935, 1936, 1948, 2454, 2480, 2481, 2485, 2486, 2487, 2541, 2543, 2622, 2676, 2677, 2686, 2687, 2692, 2695, 2712, 2727, 2729, 2732, 2733, 2734, 2740, 2742, 2743, 2744, 2745, 2746, 2769, 2770

</details>

- [x] Triage 318 short entries. See short descriptions below for dispositions.

<details>
<summary>Show 318 IDs</summary>

174, 182, 237, 257, 283, 284, 289, 292, 297, 319, 349, 354, 355, 371, 379, 380, 382, 439, 441, 454, 487, 493, 498, 500, 501, 505, 507, 527, 529, 530, 538, 580, 584, 595, 598, 604, 614, 621, 624, 672, 674, 675, 683, 688, 695, 711, 722, 801, 804, 820, 821, 908, 909, 910, 911, 912, 913, 914, 915, 916, 917, 918, 919, 922, 923, 926, 927, 958, 959, 961, 962, 976, 978, 979, 983, 1022, 1089, 1090, 1091, 1092, 1093, 1098, 1099, 1100, 1101, 1102, 1104, 1114, 1115, 1116, 1119, 1120, 1132, 1138, 1185, 1186, 1188, 1198, 1204, 1214, 1239, 1240, 1241, 1243, 1245, 1248, 1252, 1273, 1274, 1275, 1284, 1285, 1288, 1292, 1293, 1294, 1325, 1360, 1361, 1372, 1373, 1376, 1381, 1384, 1391, 1396, 1400, 1406, 1410, 1438, 1446, 1458, 1461, 1462, 1464, 1466, 1467, 1468, 1469, 1470, 1471, 1472, 1473, 1489, 1492, 1493, 1496, 1497, 1498, 1501, 1502, 1503, 1504, 1508, 1510, 1513, 1515, 1516, 1521, 1528, 1531, 1536, 1537, 1546, 1574, 1575, 1579, 1581, 1584, 1589, 1590, 1591, 1592, 1603, 1635, 1637, 1651, 1653, 1657, 1658, 1661, 1662, 1666, 1679, 1683, 1688, 1717, 1718, 1723, 1724, 1725, 1726, 1727, 1728, 1729, 1730, 1731, 1737, 1738, 1739, 1740, 1741, 1742, 1743, 1752, 1753, 1754, 1755, 1773, 1775, 1776, 1777, 1778, 1779, 1795, 1803, 1807, 1839, 1853, 1854, 1855, 1856, 1857, 1858, 1859, 1861, 1862, 1868, 1870, 1872, 1874, 1875, 1876, 1881, 1904, 1905, 1907, 1908, 1911, 1912, 1913, 1916, 1918, 1919, 1920, 1921, 1924, 1938, 1939, 1940, 1950, 1952, 1953, 1954, 1956, 1959, 1960, 1967, 1971, 2478, 2529, 2531, 2532, 2535, 2536, 2537, 2538, 2539, 2540, 2542, 2549, 2564, 2621, 2645, 2662, 2670, 2678, 2682, 2699, 2700, 2701, 2702, 2703, 2704, 2705, 2706, 2707, 2708, 2709, 2710, 2711, 2713, 2714, 2715, 2716, 2717, 2718, 2719, 2720, 2721, 2722, 2723, 2724, 2749, 2750, 2751, 2752, 2753, 2754, 2755, 2756, 2757, 2758, 2759, 2760, 2774, 2775, 2777

</details>

- [x] Newly numbered records this pass (121)

<details>
<summary>Show 121 IDs</summary>

12, 48, 50, 51, 57, 91, 92, 94, 132, 145, 148, 161, 172, 178, 189, 211, 222, 235, 245, 260, 265, 275, 308, 331, 351, 373, 395, 397, 406, 418, 468, 513, 569, 571, 572, 578, 583, 591, 622, 623, 628, 629, 691, 713, 1001, 1013, 1014, 1019, 1086, 1087, 1088, 1192, 1208, 1209, 1210, 1244, 1266, 1270, 1287, 1290, 1304, 1312, 1412, 1414, 1415, 1424, 1425, 1426, 1430, 1450, 1452, 1457, 1475, 1478, 1490, 1530, 1576, 1602, 1607, 1616, 1670, 1680, 1686, 1734, 1736, 1744, 1745, 1842, 1865, 1877, 1915, 1949, 1969, 2482, 2484, 2494, 2530, 2624, 2633, 2636, 2637, 2638, 2661, 2663, 2664, 2665, 2667, 2668, 2674, 2675, 2689, 2690, 2691, 2726, 2728, 2731, 2735, 2736, 2737, 2762, 2771

</details>

## Priority review · 19 December 2026

- 18:53 UTC · Lincoln requested continuing the checklist. Codex opened the 24 missing/placeholder records and 44 longest source descriptions. Check same-record translations, local backup matches and variation conflicts before filling gaps.

### Results and remaining work

- [x] Codex reviewed all 68 priority IDs against snapshot 3b62c20f. Added 51 three-step English guides in `src/features/exercise-library/englishGuides.ts`. Other locales retain their existing guidance. No catalog, workout, API or media changes.
- [x] Filled 18 gaps. Same-record Spanish supplied 56, 71, 139, 165, 205, 208, 366, 543, 802, 803. German supplied 346, 367, 375, 539, 575. Portuguese supplied 477, 702. The local legacy catalog supplied barbell Overhead Press (687).
- [x] Condensed 33 long entries with the original under Full instructions. Used the English records with additional Spanish detail for 194 and legacy Chin-Up and Plank for 152 and 1307. IDs 84, 152, 194, 239, 256, 348, 369, 570, 616, 718, 957, 1080, 1112, 1113, 1131, 1207, 1261, 1303, 1307, 1377, 1449, 1474, 1476, 1477, 1511, 1512, 1593, 1702, 1704, 1735, 1747, 1751, 1947.
- [x] Recounted 986 unique snapshot records using the eight localized IDs, English guide keys and sourceGuide steps. 534 have numbered guidance (8 localized + 51 English + 475 formatted). 452 remain without numbered steps (6 + 11 + 117 + 318). Recheck on catalog refresh.
- Open at that checkpoint · Content reviewer to confirm six missing variants before writing instructions. Resolve equipment or grip for 258, 259 and 510, narrow stance for 341, conflicting movement for 516 and machine versus dumbbell for 556.
- Open at that checkpoint · Content reviewer to verify 11 long entries. Check advanced technique for 282, 423 and 1263. Identify the variant or resolve contradictory cues for 508, 545, 1096 and 1748. Obtain actual steps for 1314, 1318 and 1320. Review 2671 as a complete routine.
- Open at that checkpoint · Verify the 51 new guides for technique and source attribution before release. Localization reviewer to assess additional languages. The medium and short passes are recorded below.
- [x] 18:57 UTC · Codex verified both TypeScript projects, production build, 1,777 Vitest tests including language switching and disclosure, lint (zero errors, four existing warnings) and git diff --check. Chrome passed three smoke checks plus four temporary 390×844 reduced-motion checks. Dumbbell Lunges Standing and Overhead Press showed three steps, Wall Squat expanded the original, and Front pull wide retained its missing state. These are browser checks only. Device, screen reader and deployed checks remain open.

## Medium descriptions · 19 December 2026

- 18:58 UTC · Lincoln approved continuation. Codex started reviewing 117 descriptions of 201–400 characters and checking existing exercise detail behavior.

- [x] 19:01 UTC · Codex checked 117 wger entries in snapshot 3b62c20f. Added 67 English three-step guides in `mediumEnglishGuides.ts`. Full instructions keeps the source available. The locale fallback, demo mapping, API and plan generator are unchanged.
- [x] New IDs 41, 137, 146, 173, 291, 294, 312, 314, 427, 448, 478, 484, 661, 974, 980, 1103, 1137, 1141, 1195, 1260, 1280, 1392, 1399, 1479, 1485, 1580, 1582, 1613, 1620, 1621, 1639, 1640, 1641, 1652, 1656, 1660, 1668, 1732, 1823, 1832, 1847, 1928, 1931, 1933, 1935, 1936, 1948, 2481, 2485, 2622, 2686, 2687, 2692, 2695, 2727, 2729, 2732, 2733, 2734, 2740, 2742, 2743, 2744, 2745, 2746, 2769, 2770.
- [x] Retain 2480 and 2487 as single swimming activities in prose. No sequence needed.
- Open at that checkpoint · Content reviewer to check conflicting variants, equipment or technique-sensitive instructions for 81, 167, 171, 193, 577, 975, 1216, 1246, 1455, 1642, 1733, 2486, 2541, 2676. Examples include the single-arm title with plural weights on 81 and the barbell cue on dumbbell side bend 577.
- Open at that checkpoint · Find complete movement instructions or confirm that prose is sufficient for 177, 364, 376, 495, 805, 828, 960, 1109, 1111, 1234, 1242, 1289, 1296, 1298, 1302, 1324, 1407, 1408, 1514, 1529, 1548, 1630, 1638, 1650, 1654, 1703, 1706, 1914, 1927, 1929, 2454, 2543, 2677, 2712. These 34 mainly describe benefits, equipment or a single action.
- [x] Recounted 601 of 986 with numbered English instructions (8 localized, 118 English, 475 automatically formatted). Of 385 without numbered steps, 17 are earlier holds, 50 remain prose in this batch and 318 short descriptions are next.
- [x] Added a Vitest check for every new ID against the pinned source and existing automatic formatting. All 1,778 tests, both TypeScript projects and production build passed. Lint had four existing warnings and zero errors.
- [x] Chrome passed three catalog smoke checks and seven temporary phone checks at 390×844 with reduced motion. Verified Glute Bridge playback by advancing video time, Wall Squat and Good Morning text expansion, Front pull wide fallback, and three steps on Dumbbell Lunges Standing, Dumbbell Front Squat and Band Finger Extensions.
- Open at that checkpoint · Review the new English wording and translations before release. Physical devices, assistive technology and deployed preview remain open.

## Short descriptions · 19 December 2026

- 19:11 UTC · Lincoln requested continuation and an ETA. Codex started the 318 short entries with 65 earlier content questions still open. Initial estimate for this pass and local verification was 10–20 minutes, excluding external review and release.

### Short pass checkpoint

- [x] Codex triaged all 318 short descriptions against snapshot 3b62c20f. Added 119 English guides with three steps, leaving the original behind Full instructions. The 23 single activities below retain prose. The remaining 176 need further work.
- [x] Recounted the 986 records. 720 have numbered English guidance (475 formatted, 8 localized and 237 English three-step guides). Of the other 266, 25 stay as prose by design and **241 need a content decision**. That includes 176 short, 48 medium, 11 long and 6 missing. These are distinct from final technique, license and translation checks on the published wording.
- [x] Used same-record text plus matching legacy catalog entries for 257, 283, 371, 507, 695, 1185, 1740 and 2715. Checked custom variants against 1931, 139, 1933, 173, 194, 283, 366, 369, 507, 543, 1702, 918, 1185, 375, 84, 1725 and 348. Preserved the custom pause and controlled return. Avoided copying the legacy Pike Push-Up because its description is a standard push-up.
- [x] The existing localized empty state now replaces standalone video prompts and the routine importer message. Actual source links and additional instructions remain visible. No changes to workout generation, demo mappings, credentials or quota policy.

<details>
<summary>119 new English guides</summary>

174, 257, 283, 284, 292, 297, 349, 371, 439, 487, 505, 507, 580, 584, 595, 598, 621, 695, 979, 983, 1089, 1091, 1098, 1100, 1101, 1115, 1185, 1198, 1284, 1288, 1325, 1373, 1376, 1391, 1396, 1400, 1410, 1464, 1470, 1472, 1489, 1492, 1493, 1497, 1498, 1501, 1502, 1513, 1581, 1651, 1653, 1661, 1662, 1666, 1683, 1723, 1724, 1725, 1726, 1727, 1728, 1729, 1730, 1731, 1740, 1741, 1752, 1753, 1754, 1773, 1775, 1776, 1777, 1779, 1795, 1881, 1911, 1912, 1913, 1938, 1940, 2478, 2529, 2540, 2662, 2670, 2678, 2682, 2699, 2701, 2703, 2704, 2705, 2706, 2707, 2708, 2709, 2710, 2711, 2713, 2714, 2715, 2716, 2717, 2719, 2720, 2724, 2749, 2750, 2751, 2752, 2753, 2754, 2755, 2756, 2757, 2758, 2759, 2760

</details>

- [x] Retain concise single activities or holds as prose (23) — 319, 527, 529, 530, 624, 908, 961, 1104, 1114, 1204, 1285, 1462, 1537, 1574, 1584, 1854, 1855, 1856, 1857, 1858, 1859, 2538, 2549.
- Open at that checkpoint · Source reviewer to find real directions for nine placeholders — 1861, 1862, 1868, 1870, 1872, 1874, 1875, 1876, 2645. Together with the earlier six blanks, 15 show the English unavailable state.
- Open at that checkpoint · Content reviewer to verify names, variants and technique before summarizing these 49 — 289, 441, 454, 614, 674, 675, 683, 722, 804, 820, 821, 923, 978, 1099, 1116, 1119, 1120, 1132, 1188, 1245, 1248, 1252, 1438, 1446, 1471, 1496, 1504, 1516, 1575, 1603, 1637, 1717, 1738, 1742, 1743, 1778, 1905, 1908, 1919, 1920, 1921, 1939, 1967, 2531, 2532, 2536, 2537, 2621, 2775. In particular, 1717 is titled Neck extension but describes triceps, and 614 describes jumping wide and narrow.

<details>
<summary>118 short entries needing more source detail or a decision to retain prose</summary>

182, 237, 354, 355, 379, 380, 382, 493, 498, 500, 501, 538, 604, 672, 688, 711, 801, 909, 910, 911, 912, 913, 914, 915, 916, 917, 918, 919, 922, 926, 927, 958, 959, 962, 976, 1022, 1090, 1092, 1093, 1102, 1138, 1186, 1214, 1239, 1240, 1241, 1243, 1273, 1274, 1275, 1292, 1293, 1294, 1360, 1361, 1372, 1381, 1384, 1406, 1458, 1461, 1466, 1467, 1468, 1469, 1473, 1503, 1508, 1510, 1515, 1521, 1528, 1531, 1536, 1546, 1579, 1589, 1590, 1591, 1592, 1635, 1657, 1658, 1679, 1688, 1718, 1737, 1739, 1755, 1803, 1807, 1839, 1853, 1904, 1907, 1916, 1918, 1924, 1950, 1952, 1953, 1954, 1956, 1959, 1960, 1971, 2535, 2539, 2542, 2564, 2700, 2702, 2718, 2721, 2722, 2723, 2774, 2777

</details>

- Open at that checkpoint · Compare those 118 with same-record translations and local equipment matches first. Record each decision by source ID. Preserve unresolved entries for review. Recount after any catalog refresh.
- Open at that checkpoint · Before release, review the new English instructions, source credit and translations. Run physical device, assistive technology and deployed preview checks above. No release date is established.
- [x] 19:15 UTC · Codex verified 1,779 Vitest tests including guide ID alignment and placeholder detection, both TypeScript projects, production build, lint (four existing warnings, zero errors) and git diff --check. Chrome passed 13 checks in 46.1 seconds. Three catalog smoke checks covered desktop, tablet and phone. Ten temporary reduced-motion phone checks covered Front Squats, Cat-Cow expansion, Hip Circles and Squat -> Stand Coordination fallbacks, Dead Bug (Custom), Leg Extension (Custom), live Glute Bridge playback, Good Morning expansion, Dumbbell Front Squat and Band Finger Extensions.
- Estimate at this checkpoint — allow 15–30 minutes for another local source comparison and verification pass on the 241 open entries. The number resolvable depends on exact source matches. Content sign-off, media expansion, real-device checks and deployment are separate.

## Source comparison · 19 December 2026

- 19:16 UTC · Lincoln approved continuation. Codex opened the 241 unresolved records, starting with the 15 unavailable descriptions. Compare variants, equipment and instructions against same-record translations and bundled sources.

### Current content checklist

- [x] 19:20 UTC · Codex compared all 241 outstanding IDs with the bundled records and legacy name candidates. Added 60 English guides in `matchedEnglishGuides.ts`. All 25 existing single activities remain prose. No new API or media mappings.
- [x] Reviewed the actual detail images for 1861, 1862, 1868, 1870, 1872, 1874, 1875, 1876. Used the standing variation for Hip Circles, a half-kneeling twist, the pictured post support for the calf stretch and the three-angle pose for Pigeon. Corroborated 1862, 1870 and 1874 against legacy Standing Hip Circles, Hamstring Stretch and Runner's Stretch. The eight guides replace placeholder prompts. No source photos were added to the repo.
- [x] Same-record Spanish or German wording informed 193, 237, 376, 379, 454, 495, 538, 912, 913, 914, 915, 926, 959, 975, 1289, 1514, 1529, 1650, 1706. Used German pike instructions for 454 because the legacy entry describes an ordinary push-up.
- [x] Used corresponding movement and equipment cues from the local legacy catalog for 354, 355, 501, 805, 828, 916, 918, 919, 1111, 1239, 1240, 1243, 1293, 1296, 1508, 1515, 1531, 1657, 1658, 1918, 1929, 2543, 2712, 2722, 2723. Adapted related wger guides for 380, 493, 1408, 1737, 1807, 1904, 2621, 2677 using 1725, 495, 718, 477 plus 152, 1753, 926, 454 and 2749 respectively.
- [x] Snapshot 3b62c20f now has 780 numbered guides (475 formatted, 8 localized and 297 English three-step), 25 intentional prose and 181 unresolved (7 unavailable, 133 other short, 30 medium and 11 long). The list below supersedes earlier queues.
- Open at that checkpoint · Confirm equipment and variants for 258, 259, 341, 510, 516, 556 and 2645. Neither the exercise images nor the translations resolve these seven. The last is an importer placeholder.
- [x] Review the 33 remaining image-backed records for exact movement matches — 81, 167, 171, 282, 364, 804, 909, 927, 958, 960, 976, 978, 1022, 1109, 1119, 1120, 1138, 1186, 1188, 1274, 1275, 1298, 1521, 1635, 1637, 1638, 1642, 1654, 1733, 1738, 1748, 1916, 1971.
- [x] Compare the other 141 entries below. See the latest checklist for holds. Avoid guessing from the title. Check equipment, language, safety cues and content credit before approval.

<details>
<summary>141 remaining entries without a catalog image but with some text</summary>

177, 182, 289, 382, 423, 441, 498, 500, 508, 545, 577, 604, 614, 672, 674, 675, 683, 688, 711, 722, 801, 820, 821, 910, 911, 917, 922, 923, 962, 1090, 1092, 1093, 1096, 1099, 1102, 1116, 1132, 1214, 1216, 1234, 1241, 1242, 1245, 1246, 1248, 1252, 1263, 1273, 1292, 1294, 1302, 1314, 1318, 1320, 1324, 1360, 1361, 1372, 1381, 1384, 1406, 1407, 1438, 1446, 1455, 1458, 1461, 1466, 1467, 1468, 1469, 1471, 1473, 1496, 1503, 1504, 1510, 1516, 1528, 1536, 1546, 1548, 1575, 1579, 1589, 1590, 1591, 1592, 1603, 1630, 1679, 1688, 1703, 1717, 1718, 1739, 1742, 1743, 1755, 1778, 1803, 1839, 1853, 1905, 1907, 1908, 1914, 1919, 1920, 1921, 1924, 1927, 1939, 1950, 1952, 1953, 1954, 1956, 1959, 1960, 1967, 2454, 2486, 2531, 2532, 2535, 2536, 2537, 2539, 2541, 2542, 2564, 2671, 2676, 2700, 2702, 2718, 2721, 2774, 2775, 2777

</details>

- [x] Both TypeScript projects, build, lint (four existing warnings), 1,781 Vitest tests and git diff --check passed. Chrome confirmed eight unavailable states before editing. Afterward 17 checks passed, covering three catalog sizes, all eight replacements, two unavailable cases, three source expansions and Glute Bridge playback. Hip Circles briefly showed a blank white panel while loading.
- Open at that checkpoint · Verify the new wording and attribution, review translations and complete release checks for devices, assistive technology and deployed playback.

### Photo loading follow-up

- 19:21 UTC · Codex observed the blank detail photo during the Hip Circles check. Verify delayed load, changing exercises and failed image fallback without changing card loading.
- [x] 19:24 UTC · Codex reproduced the missing status in a failing component test. Detail photos now load immediately with localized feedback. The selected photo resets on URL changes. An error or 12-second timeout activates the existing fallback. Catalog thumbnails keep lazy loading. Written steps stay visible throughout.
- [x] An initial Chrome run passed 16/17 with Side stretch still loading at 8.5 seconds. Added a timeout test and confirmed the final 18/18 Chrome checks, including an intentionally delayed Hip Circles photo, a successful Side stretch load and an independently stalled Side stretch. All 1,783 Vitest tests passed along with both TypeScript projects, the production build and lint (zero errors and four existing warnings). The browser checks used a temporary local spec in addition to the three tracked catalog smoke tests.
- Open at that checkpoint · On physical devices, throttle the connection, verify that guidance stays readable and confirm a photo failure returns to the muscle map or placeholder. Check that the status is announced once by assistive technology.

## Image review · 19 December 2026

- 19:29 UTC · Lincoln requested continuation. Codex began checking 33 remaining image-backed entries against their titles, equipment, source text and translations. Baseline is 780 numbered guides and 181 open content decisions.
- 23:59 UTC · Codex completed the first Chrome inspection of all 33 details and three catalog smoke tests. Reviewed all five alternate images for 167, 171, 958 and 1022 on phone layout. The extra TRX diagrams repeat the lead. Added 21 guides, excluded four misleading illustrations and two duplicates. Lincoln requested continued work. Check final gallery behavior, then compare text-only variants.

### 20 December 2026 · 00:01 UTC

- [x] Codex reviewed the displayed media and wording for all 33. Added English guides for 81, 167, 171, 364, 909, 927, 958, 960, 976, 978, 1120, 1138, 1186, 1188, 1274, 1298, 1521, 1635, 1642, 1733, 1971. Source cues and Spanish text were used for 909 whose first video frame was blank. ID 167 describes the illustrated bench option. ID 978 follows the bent-knee illustration and Spanish instructions. Treat all 21 as pending technique and localization review.
- [x] Added manual Previous and Next image buttons with localized labels in en, es, de and pt. Of 77 multi-image records, 76 have 109 eligible extra stills after filtering. CrossFitOS remains first. The gallery only appears when catalog photos are displayed. It loads one selected image at a time, skips errors and timed-out images and retains the original final fallback. Extra GIFs stay out. These counts describe eligibility, not verified playback or a motion sequence.
- [x] Excluded the specific conflicting photos for 804 (pull-up during a hang), 1109 (two-arm machine instead of cable curl), 1119 (wide grip), 1748 (inner pads) and duplicate diagrams on 958. A new asset URL remains eligible.
- Open at that checkpoint · Resolve the image holds below except 1748, resolved in the text review. Confirm advanced technique on 282 and 1916, grip on 804 and 1119, equipment or movement on 1022, 1109, 1275, 1637, 1638, 1654 and 1748, and separate the two choices on 1738.
- [x] Recounted 801 numbered, 25 intentional prose and 160 open. Verified 1,786 Vitest tests, both TypeScript projects, build and lint (four existing warnings). Seven initial Chrome checks included browsing all five extra images. Final 15 Chrome checks passed after exclusions, with keyboard and wraparound on 167, 171 and 1022, four exclusions, five guides with source expansion and three catalog sizes.
- Open at that checkpoint · Check remaining alternate photos visually, verify with screen readers and hardware, and confirm deployed fallback. Preview and release are pending.

## Text and equipment review · 20 December 2026

- 00:02 UTC · Codex opened the 141 text-only source candidates and the held hip abduction entry. Check duplicate movements, custom exercise templates and contradictions across languages. Keep the raw snapshot intact.

### Current checklist · 00:05 UTC

This section supersedes earlier coverage counts. The raw bundled snapshot remains 3b62c20f.

- [x] Codex added three English steps for 36 of 141 text candidates in `relatedEnglishGuides.ts`. IDs 382, 441, 498, 577, 801, 911, 962, 1093, 1102, 1116, 1234, 1245, 1273, 1292, 1314, 1324, 1361, 1407, 1461, 1467, 1473, 1510, 1528, 1546, 1548, 1688, 1853, 1914, 1950, 2539, 2541, 2700, 2702, 2718, 2721, 2774. Compared the local legacy movements with related catalog entries including 152, 320, 538, 822, 999, 1650, 1672, 1852, 1857, 1872 and 1879. Preserved custom pause cues and the prescribed roller passes. No new exercise IDs or vendor calls.
- [x] Resolved 1748 separately using the matching seated machine setup in 1672 and the legacy Thigh Abductor. Added steps, a tip and a common mistake in English, Spanish, German and Portuguese. The existing profile picker offers English and Spanish. No change to language availability.
- [x] Withheld specific conflicting source phrases in the display resolver. ID 577 describes a dumbbell but mentions gripping a barbell, 1748 places pads on the wrong side for the outward motion and 1717 pairs an English neck title with triceps instructions. Corrected wording can appear on a later refresh. The English neck entry now shows unavailable, bringing the missing count from seven to eight.
Historical snapshot, superseded by the continuation below.

- [x] Reconciled 986 IDs. 838 have numbered English guidance (475 automatically formatted, 354 English three-step, 9 localized). 25 retain concise prose. **123 open** across the three groups below. Having steps does not constitute technique sign-off.
- At that review · Confirm movement, equipment and usable English instructions for eight — 258, 259, 341, 510, 516, 556, 1717, 2645. Check 1717 against the Spanish name and muscle tags before any restoration.
- At that review · Review the 11 image holds — 282, 804, 1022, 1109, 1119, 1275, 1637, 1638, 1654, 1738, 1916. See the image review for conflicts.
- At that review · Review the 104 source-only holds below. Prioritize contradictory entries (614, 917, 1096, 1603), then obtain clear sources for incomplete techniques. Keep the distinction between a single activity and a sequence.

<details>
<summary>104 text-only entries with incomplete or ambiguous evidence</summary>

177, 182, 289, 423, 500, 508, 545, 604, 614, 672, 674, 675, 683, 688, 711, 722, 820, 821, 910, 917, 922, 923, 1090, 1092, 1096, 1099, 1132, 1214, 1216, 1241, 1242, 1246, 1248, 1252, 1263, 1294, 1302, 1318, 1320, 1360, 1372, 1381, 1384, 1406, 1438, 1446, 1455, 1458, 1466, 1468, 1469, 1471, 1496, 1503, 1504, 1516, 1536, 1575, 1579, 1589, 1590, 1591, 1592, 1603, 1630, 1679, 1703, 1718, 1739, 1742, 1743, 1755, 1778, 1803, 1839, 1905, 1907, 1908, 1919, 1920, 1921, 1924, 1927, 1939, 1952, 1953, 1954, 1956, 1959, 1960, 1967, 2454, 2486, 2531, 2532, 2535, 2536, 2537, 2542, 2564, 2671, 2676, 2775, 2777

</details>

- [x] Codex verified 1,792 Vitest tests across 235 files, both TypeScript projects, production build, lint (zero errors, four pre-existing warnings) and git diff --check. Chrome passed three catalog smoke tests and nine temporary phone checks. Verified hip abduction in English and Spanish, side bend, neck fallback, Y-raise, rowing, Crunches gallery, TRX and live Glute Bridge video.
- Open at that checkpoint · Review authoring, translation quality, source credit and the remaining alternate photos. Check screen readers, real devices, deployed API fallback, CSP and quota usage before release. No push, PR, deployment or credential changes.

## Checklist continuation · 20 December 2026

- 00:50 UTC · Lincoln approved continuing from the live checklist. Codex reopened the 8 unavailable, 11 image and 104 text holds at e77b32c. Check the four highlighted contradictions first, then compare animation candidates. Local verification and release review remain separate.
- 00:53 UTC · Codex reviewed the motion and equipment of 13 existing clips in Chrome. The reverse lunge uses two dumbbells. Move the mapping from bodyweight 999 to dumbbell 1651. Three initial pose checks had an ambiguous test selector matching two attribution elements. All three passed after selecting the Center control. No provider copies added to the project.
- 00:56 UTC · Codex added 11 English guides, suppressed conflicting excerpts on 614, 917, 1096 and 1603 and updated media assignments. Regression checks in progress.

- 00:57 UTC · Codex verified 1,804 Vitest checks in 235 files, typecheck, production build and lint (zero errors, four existing warnings). Chrome passed 3 smoke and 18 temporary mobile checks including all newly assigned media, the 999 fallback, 341 and the four conflicts. No hosted release.

### Source decisions

- [x] Added three steps each in `reviewedEnglishGuides.ts`. For 341 use the German narrow-stance Smith title and legacy Smith Machine Squat. For 614 compare German and legacy squat jumps. For 917 compare 1745 and use a bar cue independent of grip bends. For 1096 compare legacy Side Leg Raises.
- [x] Matched 423, 500, 1360 and 1438 against their existing demonstrations and movement descriptions. Compared 722 with legacy Barbell Step Ups. Used 512 to check the narrow row on 1119 and the seated diagram for 1654. Keep the conflicting wide photo excluded.
- [x] Filter only the conflicting snippets in display.ts. Check English on 614, English and Spanish on 917, all four languages on 1096 and English and Portuguese on 1603. Corrected descriptions can pass through. A missing translation can show the unavailable message. The catalog snapshot is unchanged.
- [x] CrossFitOS CC BY-SA 4.0 mappings in src/lib/exerciseDemo.ts share the original movement slug. Video pairs (existing ID → additional IDs) are 331 → 9 and 960, 320 → 1314, 984 → 1324, 1650 → 577 and 1188, 371 → 2749, 294 → 2751, 178 → 2752 and 1572 → 2753. Pose 1872 → 2774. Removed the free-hand position requirement on 1188. Kept 2755 separate from 1289 because the clip lacks back support.
- [x] Moved the weighted reverse lunge from 999 to 1651. API tests reject 999 before provider access and verify simultaneous swing requests plus a repeat use one provider lookup in a warm instance.

### Historical queue at 01:30 UTC

986 = 855 numbered (475 formatted + 371 authored English + 9 localized) + 25 concise prose + **106 pending**.

- At that checkpoint · Resolve eight unavailable entries. Check equipment on 258, 259, 510 and 556, movement names on 516 and 1717, the band setup on 1603 and the placeholder on 2645.
- At that checkpoint · Resolve eight image holds — 282, 804, 1022, 1109, 1275, 1637, 1738, 1916. Compare the single-arm row title on 1637 with the high cable pulldown instructions.
- At that checkpoint · Review 90 source-only entries. For 545 obtain a matching demonstration and for 1742 obtain an expert-reviewed transition.

<details>
<summary>90 open text IDs</summary>

177, 182, 289, 508, 545, 604, 672, 674, 675, 688, 711, 820, 821, 922, 923, 1090, 1092, 1099, 1132, 1214, 1216, 1241, 1242, 1246, 1248, 1252, 1263, 1294, 1302, 1318, 1320, 1372, 1381, 1384, 1406, 1446, 1455, 1458, 1469, 1471, 1496, 1503, 1504, 1516, 1536, 1575, 1579, 1589, 1590, 1591, 1592, 1630, 1703, 1718, 1739, 1742, 1743, 1755, 1778, 1803, 1839, 1905, 1907, 1908, 1919, 1920, 1921, 1924, 1927, 1939, 1952, 1953, 1954, 1956, 1959, 1960, 1967, 2454, 2486, 2531, 2532, 2535, 2536, 2537, 2542, 2564, 2671, 2676, 2775, 2777

</details>

- At that checkpoint · Before release, review technique and translations, confirm attachment type for 917 and upstream equipment corrections for 1638 and 1654, review alternate photos and attribution, test real devices and screen readers, verify hosted CSP, fallback and provider usage. The warm cache cannot enforce a global daily cap across instances.

- 00:58 UTC · Codex verified the seven other guides render three steps each. Second Chrome pass finished 13/13 including smoke checks and preview captures. At 850 ms the 1651 player was still black on reduced motion in one capture. Playback advanced on the explicit play check. Recheck cold loading on phones. Temporary specs and preview images remain outside the repository. git diff --check passed.

- 01:27 UTC · Codex resumed at abfaef0. Check cold media loading and the 545, 1742 and 1638 holds before expanding the numbered guides.
- 01:29 UTC · Codex added six guides and corrected library equipment for 1638 and 1654. Added a localized loading status while waiting for clip data. Checking the library, playback, image fallback and reduced motion. No workout generator or provider changes.

- 01:30 UTC · Codex verified the 106 remaining records against the pinned catalog. Six new guides in reviewedEnglishGuides.ts bring the authored English total to 371. No new media mappings or quota changes.
- [x] Checked 683 against legacy Power Clean, 910 against Natural Glute Ham Raise, 1466 against 148, 1468 against the legacy lying triceps extension behind the head, 1638 against 1901 and the diagram, and 1679 against 716. Human technique approval remains open.
- [x] Corrected two library labels and search terms in display.ts before the page builds its filters. All four titles and the illustration support Barbell for 1638. The padded machine shown for 1654 replaces Gym Mat. Corrections require the matching ID, title and old equipment. The snapshot and plan inputs are unchanged.
- [x] Retained 545 because the legacy Scissor Kick moves vertically but the three catalog translations do not establish direction. The 1742 pose confirms only a face-down hold with extended arms. Neither resolves entry or exit.
- [x] Verified 1,806 Vitest tests in 235 files, typecheck, production build and lint (four existing warnings, zero errors). Chrome passed three smoke and eight temporary mobile checks. To reproduce, open 1651 at 390 × 844 with reduced motion and delay the reverse-lunge assets by 1.8 seconds. Confirm the localized loading status clears, playback waits for Play and elapsed time then advances. Check 1638 and 1654 for corrected equipment. Physical devices and deployed conditions remain open.

- 01:59 UTC · Codex resumed at 526490b to classify all 106 outstanding records, check additional video candidates and verify release readiness locally.
- 02:01 UTC · Codex reviewed the 8 image holds and tested 10 existing clips plus the plank pose in Chrome (14/14 with smoke checks). Verified ten additional video matches and one pose. No new slugs. Hold 1219 because grip is unclear and 604 because the speed variation is unconfirmed.
- 02:04 UTC · All 11 new entries passed playback or pose checks in Chrome. Codex checked all 109 alternate stills, compared 12 galleries to their lead photos and excluded specific mismatches and duplicates. Added 42 guides. Verifying counts and user flows.

### Catalog review and source ledger · 20 December

- [x] 02:07 UTC · Codex reconciled all 106 previous holds. 43 resolved, 63 listed once above. Ten long, unresolved English descriptions (177, 282, 508, 545, 1216, 1246, 1263, 1302, 1455, 2486) have concise overviews and expandable originals. The remaining 45 partial entries have short source copy. Eight entries lack usable English instructions.
- [x] Codex checked all 109 eligible alternate stills in Chrome, compared suspect galleries with their lead images and removed 26 alternates from rotation. 83 remain across 67 records. Check 50, 203, 349, 456, 458, 537, 1022 and 2494 for duplicates. Plank 458 also had an unrelated table and a different exercise. Excluded conflicting media on 622, 691, 1573 and 1738. The 1573 logo and feet-supported rollout conflict with the kneeling guide. No vendor files or signed URLs committed.
- [x] Codex checked ten existing videos and one pose, then all new assignments in Chrome. CrossFitOS CC BY-SA 4.0. Same-slug pairs (original → additional) are 73 → 2700 flat barbell press, 152 → 1292 chin-up, 194 → 2706 parallel bar dips, 283 → 979 straight hanging leg raise, 507 → 1700 and 2710 barbell Romanian deadlift, 959 → 674 suspension row, 984 → 1907 forward lunge, 1904 → 135 and 2702 machine fly. Forearm plank 458 → 1307 is a pose. Both passes were 14/14 including smoke. No additional unique videos or poses.
- [x] Codex checked all 54 changed details on a 390 × 844 Chrome viewport with reduced motion. The first screenshot exposed the calf highlight on 1603. Corrected the library to emphasize hamstrings and rechecked all 54, including the Legs label. Confirmed the new map visually. Workout generation and the pinned snapshot were untouched.

#### Guide evidence

The 43 entries in crossCheckedEnglishGuides.ts use the pinned wger record plus the comparisons below. These are editorial checks, pending human technique review.

- Legacy catalog comparisons cover 675 (Turkish Get-Up with the wger dumbbell), 923 (incline rows then dumbbell shrugs), 1446 (Clean and Jerk), 1703 (Tricep Dumbbell Kickback and 655), 1839 (Kneeling Hip Flexor example) and 1927 (lat pulldown with the underhand grip confirmed by translations).
- Same-catalog checks cover 1248 and 1252 against 1245, 1503 against 2779, 1579 against the named shuttle distances, 1743 against its hanging instructions, 1907 against the 984 video and 2671 against the full warm-up sequence. For 1738 keep the two alternatives distinct. For 1603 keep the unrelated hammer-grip wording suppressed.
- Additional references checked through indexed excerpts for setup, terminology and direction follow. No third-party media was imported.

- 289 · [Hang high pull](https://www.youtube.com/watch?v=iYsW9-JHFuA)
- 672 · [Bowflex seated rotation](https://download.bowflex.com/supportdocs/OM/Bowflex/BFX_Sport_OM_RevB_web.pdf#page=64)
- 674, 1738 · [TRX suspension row](https://www.trxtraining.com/blogs/news/what-is-suspension-training)
- 922 · [Seated cable shrug](https://www.muscleandstrength.com/exercises/seated-cable-shrug.html)
- 1090 · [Caliathletics V push-up](https://caliathletics.com/wp-content/uploads/2019/09/Handstand-ebook.pdf#page=20)
- 1109 · [Single-arm cable curl](https://musclemagfitness.com/single-arm-cable-concentration-curl/)
- 1132 · [CrossFit hip extension](https://www.crossfit.com/250326)
- 1214 · [Tuck front lever](https://calisthenics.com/exercise/tuck-front-lever/)
- 1241, 1242 · [AAOS band directions](https://www.orthoinfo.org/bodypart/foot-ankle/foot-and-ankle-conditioning-program/)
- 1318 · [Sydney Sports Medicine Centre skipping drill](https://www.ssmc.com.au/resources/running/Running-Drills.pdf#page=1)
- 1320 · [Queensland Health floor dips](https://hw.qld.gov.au/physical-activity/dips-on-floor-bench/)
- 1372 · [HKU assisted dip setup](https://www.cse.hku.hk/document/exercises-Active-BicepsTriceps.pdf#page=1)
- 1384 · [Machine pullover pads](https://www.chunkfitness.com/exercises/back-exercises/lat-exercises/pullovers-machine)
- 1536 · [St George’s shoulder stretch](https://www.stgeorges.nhs.uk/wp-content/uploads/2020/09/Cuff-Class-Exercise-Booklet.pdf#page=3)
- 1591 · [NHS breathing](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/)
- 1592 · [Mindful guided practice](https://www.mindful.org/meditation-for-beginners-video/)
- 1603 · [Set Physical Therapy standing band curl](https://setptusa.com/blog/favorite-exercises/standing-hamstring-curls/)
- 1739 · [Shrimp squat](https://www.muscleandfitness.com/workouts/leg-exercises/shrimp-squat-how-to-do-it-benefits-muscles-worked-common-mistakes/)
- 1803 · [HKU trap bar](https://cse.hku.hk/document/exercises-SHSC-GlutesQuadsHipHamstrings.pdf#page=9)
- 1953 · [Bent-knee rotation](https://www.seannal.com/4528910/NoFailWorkoutSystem.pdf#page=39)
- 1954 · [Rollover to V-sit](https://drfitology.com/exercises/lower-back/rollover-into-v-sits)
- 1956 · [Fire hydrant circles](https://www.muscleandstrength.com/exercises/fire-hydrant-circles)
- 1959 · [Oxford University Hospitals seated stretch](https://www.ouh.nhs.uk/media/jm4omt4w/103503pain.pdf#page=9)
- 1960 · [Elevated foot setup](https://www.themovementstandard.com.au/blog/how-to-hip-flexor-stretches)
- 1967 · [Seated dumbbell press terminology](https://skepticaldragoon.it/2019/03/10/lento-avanti/)
- 2454 · [Scapular raises](https://www.dallah-hospital.com/assets/Library/Gallery/Educational%20Content%20AR/Scapular%20%28shoulder%20blades%29%20Exercises_V3.pdf#page=14)
- 2564 · [Functional Movement Systems 90/90 setup](https://www.functionalmovement.com/Exercises/802/90_90_breathing_position)

### Verification and keyboard follow-up · 20 December 2026

- [x] 02:09 UTC · Codex reproduced lost focus after Escape on desktop, tablet and phone with a simulated 204 demo response. All three checks failed before the fix. The library now retains the initiating card through related exercise navigation and restores focus on close when the card is still present. Keyboard events on the favorite control no longer open the card.
- [x] 12:49 UTC · Codex verified 12/12 Playwright checks in Chromium and WebKit. The missing WebKit build was installed locally with `npx playwright install webkit`. With the local dev server on port 5173 run `PLAYWRIGHT_USE_EXISTING_SERVER=1 npx playwright test playwright/exercise-library.smoke.spec.ts --project=chromium --project=webkit --workers=1 --retries=0 --trace=off`. The keyboard checks simulate a missing demo at 1440, 834 and 390 px. Open the card with Enter, confirm all three steps, expand Full instructions and press Escape to return to the card. Physical hardware, assistive technology and hosted fallback remain open.
- [x] Codex ran `npm run test:run -- --maxWorkers=4` (1,815 tests across 236 files), `npm run typecheck`, `npm run build`, `npm run lint` (zero errors and four existing warnings) and `git diff --check`. Run `npm run test:run -- CatalogGuidance` after a snapshot or mapping change. The test renders all 986 English records and checks totals for numbered guidance, overviews, unavailable descriptions, media and galleries. Review unexpected differences before updating expectations.

- 12:53 UTC · Codex resumed at f0f883a. Recheck outstanding equipment and motion variants against the original translations, equipment documentation and exercise references. Keep uncertain variants in the queue.
- 12:56 UTC · Codex drafted 17 guides including one missing bench row and two previously summarized entries. Corrected the 3008 machine tag. A test caught a search-index replacement that left Bodyweight in the search text. Fixed the expression and queued the catalog, browser and full-suite checks.

### Movement examples · 20 December 2026

- [x] 12:58 UTC · Codex added 17 English guides in movementEnglishGuides.ts and replaced the cycling and rowing overviews with named examples. Equipment choices for broad entries are examples, not changes to plan generation. The seven records without usable instructions are 258, 259, 516, 556, 1637, 1717 and 2645.
- [x] Corrected the displayed and searchable equipment on 1924 after checking [gym80’s 3008 specifications](https://gym80.de/en/product/3008/). The adjustable foot pad is confirmed. Keep the movement open until a machine-specific procedure is verified. Verify the original source via Exercise information.
- [x] Added a concise English overview for the other 31 incomplete source records. Keep all 39 overviews in the queue. When resolving an ID, remove its overview, update the group count and ID list under Current review queue, then rerun CatalogGuidance. Preserve the group format so the test can detect stale IDs, duplicates and omissions.
- The active content review includes these 17 guides, particularly the advanced tuck planche and barbell movements. The references are cross-checks from indexed excerpts, including text descriptions of videos. No external clips were embedded.

| IDs | Evidence and chosen setup |
|---|---|
| 177, 508, 510 | [Stationary bicycle](https://www.cuh.nhs.uk/patient-information/cardiac-rehabilitation-cycling-programme/), [barbell row](https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/) and [prone dumbbell row](https://www.opexfit.com/blog/10-row-variations-for-the-horizontal-pull-pattern) |
| 604 | [Speed deadlift](https://www.bigbendsc.com/blog/the-speed-deadlift) with the catalog’s barbell deadlift setup. No new rest interval or load prescribed. |
| 1092, 2542 | [ACE boxing combinations](https://www.acefitness.org/resources/everyone/blog/5472/boxing-inspired-workout/?pageID=494) and [Cleveland Clinic bag work](https://health.clevelandclinic.org/benefits-of-boxing). Lead jab and jab-cross examples. |
| 1294, 1406 | [Standing leg curls](https://www.kingstonandrichmond.nhs.uk/patients-and-families/patient-leaflets/home-exercise-programme-falls-prevention) and [floor elbow extensions](https://www.youtube.com/watch?v=O8WGl4_aYTQ) |
| 1458, 1469 | [Single-arm diagonal Y raise](https://fortabo.com/en/exercises/single-arm-cross-body-cable-y-raise/) and [bent-over chest fly](https://www.gettfit.com/exercise-database/chest/bent-over-cable-fly/) |
| 1471 | [Braced position](https://legionathletics.com/kroc-rows/) and [Kroc row pull](https://iridium.fit/exercises/back/kroc-row) |
| 1589, 1590 | [Seated hamstring stretch](https://www.torbayandsouthdevon.nhs.uk/uploads/stretches.pdf#page=3) and [gentle neck stretch](https://www.nhs.uk/live-well/exercise/flexibility-exercises/) with the existing shoulder stretch |
| 1718, 1916 | [High pulley row](https://liftmanual.com/cable-single-arm-high-row/) with the source’s free-hand support and [controlled tuck planche](https://calisthenics.com/exercise/tuck-planche/) with the existing diagram |
| 2535 | [Static knee extension](https://providephysiotherapy.org.uk/wp-content/uploads/2021/11/Weak-Painful-Knee-Stage-1.pdf#page=3) with [opposite ankle resistance](https://remotephysios.com/physiotherapy-exercise-library/109) |
| 2777 | [Bench positioning](https://www.youtube.com/watch?v=cdokW23rE88) and [Garhammer raise progression](https://www.synergystrength.ca/blog/garhammer-raise) |

- [x] 12:59 UTC · Codex verified all 63 prior queue entries in a temporary 390 × 844 Chrome check with reduced motion. Confirmed each new first step and three-item list, each overview with original disclosure, all seven unavailable messages and the corrected machine label. Removed the temporary spec from the project. The permanent catalog test now compares the sorted unresolved IDs from all 986 rendered records with every group in Current review queue.
- [x] 12:59 UTC · Codex ran 1,816 passing Vitest tests in 236 files, typecheck, production build, lint (four existing warnings, zero errors), git diff --check and 12/12 Chromium and WebKit library checks. No media, API, deployment or credential changes. Physical devices, assistive technology, technique review and hosted verification remain open.
