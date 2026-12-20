# Handoff and PR draft · Guide exercise technique in the library

## Status
Local feature branch for preview_b. Lincoln provided a local key. Codex implemented and tested the pilot. See [tracking checklist and provider setup](../EXERCISE_GUIDANCE.md).

## What changed
The title no longer covers the illustration. 86 looping videos across 106 entries, 12 three-angle holds across 14 entries, nine localized guides, 431 English three-step guides and 475 additional English descriptions with numbered steps help users follow the movement. The catalog gallery supports 83 extra stills on 67 records when the photo fallback is visible. Reviewed all 109 previous alternates. Exclusions use exact URLs so replacement photos remain eligible. Workout selection and generation are unchanged.

## Contracts
GET /api/exercise-demo?id=wger:1551 uses a server-only key. The app receives only validated media metadata, expiry and credit. No schema migration. See the tracker for fallback status codes and quota behavior.

## How to test
Run npm ci and npm run dev. Open Exercises, check the three Plank angles, search Push-Up, test speed, positions, replay and pause, then open Full instructions. Check Exercise information for the original license. Test Dumbbell Goblet Squat for a static fallback. Repeat without the key after restarting Vite. Run the tracker checks and the exercise-library smoke and contrast specs. Check the missing message on Squat -> Stand Coordination and three steps on Hip Circles and the full source on Cat-Cow. Check three steps on Dumbbell Front Squat and Dumbbell Lunges Standing, expand Wall Squat and verify the missing state on Front pull wide. Attach the local before/after previews on publication.

## Not done and why
The [priority review](../EXERCISE_GUIDANCE.md#priority-review--19-december-2026) lists the original 17 priority holds and their blockers. The [medium review](../EXERCISE_GUIDANCE.md#medium-descriptions--19-december-2026) added 67 guides and retained 50 prose entries, including two single activities. The [short review](../EXERCISE_GUIDANCE.md#short-descriptions--19-december-2026) added 119 guides and left 23 single activities in prose. The [source comparison](../EXERCISE_GUIDANCE.md#source-comparison--19-december-2026) resolved 60 more, including eight missing descriptions. The [image review](../EXERCISE_GUIDANCE.md#image-review--19-december-2026) added 21 guides. Check manual image navigation on Crunches and the single diagram on Biceps with TRX. The [live queue](../EXERCISE_GUIDANCE.md#current-review-queue) lists 46 remaining decisions. Of these, 39 have an English overview with source text and seven still lack usable instructions. The catalog test compares the actual pending IDs against this queue. Run npm run test:run -- CatalogGuidance to reconcile the rendered counts. Check Barbell Clean and press and Machine Lateral Raise for corrected library equipment. With reduced motion and a cold cache, verify the loading label clears and playback waits for Play. Check Dumbbell Rear Lunge for the weighted clip and Reverse lunges for bodyweight instructions without that clip. Verify Leg curl with elastic highlights hamstrings, Scissors opens with an overview, and Single arm row with ID 1637 suppresses the conflicting pulldown cue. Review the seven missing English descriptions first. The gym80 3008 is a machine. Its setup still needs review. Confirm all authored guidance before release.

Publication, Vercel environment changes and deployment await release review. Only local credentials were provided.

## For other lanes
Native reviewers should check video controls and device layouts. Localization reviewers should verify the nine localized guides against exercise source text.

## For Lane A
Record release notes and update the board upon integration. Retain attribution. Disable the server key to turn off external clips.

## New issues found
The vendor wraps results in data. The parser and fixtures now match. The provider's kettlebell squat is unsuitable for the dumbbell variant.

## Unverified
Deployed CSP, real devices, screen readers, load across multiple Vercel instances and coverage beyond the reviewed name matches.

## Questions for Lincoln
No outstanding implementation questions. Release and broader coverage remain separate decisions.

## Keyboard and fallback checks
The [verification log](../EXERCISE_GUIDANCE.md#verification-and-keyboard-follow-up--20-december-2026) records 1,815 passing tests and 12 Chromium and WebKit checks. With a simulated 204 response, keyboard users can expand the full instructions and return to the originating card with Escape. The [remaining checks](../EXERCISE_GUIDANCE.md#remaining-release-checks) cover hardware, screen readers, content review and deployment.

## Latest content checks
At 12:59 UTC on 20 December the catalog had 915 numbered guides, 25 concise activities, 39 overviews and seven unavailable descriptions. All 1,816 tests and 12 browser smoke checks passed. See [movement examples](../EXERCISE_GUIDANCE.md#movement-examples--20-december-2026) for the 17 guide references. Run `npm run test:run -- CatalogGuidance` after changing a guide or review group to check the exact pending IDs against the tracker.
