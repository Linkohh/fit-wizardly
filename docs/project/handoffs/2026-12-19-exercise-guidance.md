# Handoff and PR draft · Guide exercise technique in the library

## Status
Lincoln authorized a [Vercel preview](https://fit-wizardly-c1m8bfz2s-lins-projects-d5791edf.vercel.app/exercises) and signed in to the CLI. Codex verified the preview from the local feature worktree. See [tracking checklist and provider setup](../EXERCISE_GUIDANCE.md).

## What changed
The title no longer covers the illustration. 86 looping videos across 106 entries, 12 three-angle holds across 14 entries, nine localized guides, 477 English three-step guides and 475 additional English descriptions with numbered steps help users follow the movement. The catalog gallery supports 83 extra stills on 67 records when the photo fallback is visible. Reviewed all 109 previous alternates. Exclusions use exact URLs so replacement photos remain eligible. Workout selection and generation are unchanged.

## Contracts
GET /api/exercise-demo?id=wger:1551 uses a server-only key. The app receives only validated media metadata, expiry and credit. No schema migration. See the tracker for fallback status codes and quota behavior.

## Demo finder

Local coverage on 21 December includes 144 CrossFitOS records and 75 wger records. Check `src/lib/exerciseDemo.ts` first. For wger, inspect `catalogVideos.ts` and `videoCredits.json` in the exercise library. Confirm equipment and movement against the original text, run `node scripts/review-wger-credits.mjs` and rerun the CatalogGuidance tests after edits. The wger player contacts the credited source only on request and consumes no CrossFitOS quota. Remove any invalid link and affected editions together.

For the 767 remaining records, Load demo opens the local step guide and submits the public catalog name to `GET /api/exercise-demo?q=Goblet%20Squat`. A custom movement starts blank. Typing alone sends nothing. The server returns up to ten names, IDs and motion types. If an equipment-prefixed query has zero hits, it tries once without the prefix. The user must choose a result. Keep equipment differences visible and never save the selection as a match.

Add `&selected=goblet-squat` to request media. The server checks membership against the same search, including on cold starts. All lookups share the provider budget and backoff. Search results expire after ten minutes in memory, with a 200-entry limit per cache. An empty array means no results. Invalid selections return 400. Missing credentials or quota can return 204. The original instructions remain available. Never store or log signed links.

To retest, open Dips and verify direct playback. Then open Dumbbell Goblet Squat, load choices, pick a movement, press Change, edit the search and resubmit. Without a key, check the unavailable state. Run the exercise library smoke suite in Chromium and WebKit.

## How to test
Run npm ci and npm run dev. Open Exercises, check the three Plank angles, search Push-Up, test speed, positions, replay and pause, then open Full instructions. Check Exercise information for the original license. Test Dumbbell Goblet Squat for a static fallback. Repeat without the key after restarting Vite. Run the tracker checks and the exercise-library smoke and contrast specs. Check the missing message on Squat -> Stand Coordination and three steps on Hip Circles and the full source on Cat-Cow. Check three steps on Dumbbell Front Squat and Dumbbell Lunges Standing, expand Wall Squat and verify the missing state on Front pull wide. Attach the local before/after previews on publication.

## Not done and why
The [priority review](../EXERCISE_GUIDANCE.md#priority-review--19-december-2026) lists the original 17 priority holds and their blockers. The [medium review](../EXERCISE_GUIDANCE.md#medium-descriptions--19-december-2026) added 67 guides and retained 50 prose entries, including two single activities. The [short review](../EXERCISE_GUIDANCE.md#short-descriptions--19-december-2026) added 119 guides and left 23 single activities in prose. The [source comparison](../EXERCISE_GUIDANCE.md#source-comparison--19-december-2026) resolved 60 more, including eight missing descriptions. The [image review](../EXERCISE_GUIDANCE.md#image-review--19-december-2026) added 21 guides. Check manual image navigation on Crunches and the single diagram on Biceps with TRX. The [live queue](../EXERCISE_GUIDANCE.md#current-review-queue) records all 46 completed drafts. The catalog test compares the actual pending IDs against this queue. Run npm run test:run -- CatalogGuidance to reconcile the rendered counts. Check Barbell Clean and press and Machine Lateral Raise for corrected library equipment. With reduced motion and a cold cache, verify the loading label clears and playback waits for Play. Check Dumbbell Rear Lunge for the weighted clip and Reverse lunges for bodyweight instructions without that clip. Verify Leg curl with elastic highlights hamstrings, Scissors opens with three steps and expandable source text, and Single arm row with ID 1637 suppresses the conflicting pulldown cue. Verify 1717 displays the single-arm cable extension with the triceps highlighted. The gym80 3008 is a machine. Its setup still needs review. Confirm all authored guidance before release.

Keys were passed to individual preview runtimes. Project-wide configuration, production and preview_b remain unchanged. See the [preview audit](../EXERCISE_GUIDANCE.md#preview-and-content-verification--20-december-2026) before refreshing the snapshot or deploying again.

## For other lanes
Native reviewers should check video controls and device layouts. Localization reviewers should check the 356 new Spanish adaptations and translation credits against the source.

## For Lane A
Record release notes and update the board upon integration. Retain attribution. Disable the server key to turn off external clips.

## New issues found
The vendor wraps results in data. The parser and fixtures now match. The provider's kettlebell squat is unsuitable for the dumbbell variant.

## Unverified
Physical devices, screen readers, load across multiple Vercel instances and coverage beyond the reviewed name matches.

## Questions for Lincoln
No outstanding implementation questions. Release and broader coverage remain separate decisions.

## Keyboard and fallback checks
The [verification log](../EXERCISE_GUIDANCE.md#verification-and-keyboard-follow-up--20-december-2026) records 1,815 passing tests and 12 Chromium and WebKit checks. With a simulated 204 response, keyboard users can expand the full instructions and return to the originating card with Escape. The [remaining checks](../EXERCISE_GUIDANCE.md#remaining-release-checks) cover hardware, screen readers, content review and deployment.

## Latest content checks
On 20 December 2026 at 1:14 PM UTC, 961 records had numbered guidance and 25 retained short prose. No missing English instructions. All 1,823 tests and 12 browser smoke checks passed. A separate Chromium phone check verified 138 steps in the 46 new drafts.

The [source ledger](../EXERCISE_GUIDANCE.md#final-46-english-drafts--20-december-2026) explains variant choices. Review the alternatives for 1919–1921 and shallow-water preparation for 2486 before release. Compare corrected names and equipment against the next feed in catalogCorrections.ts. The library leaves the snapshot intact. After editing variationGuides.ts or the checklist, run `npm run test:run -- CatalogGuidance` to verify the ID lists and totals.

The [local recheck](../EXERCISE_GUIDANCE.md#local-recheck--20-december-2026) corrected seven prose entries, including the German text under English for the timed swim. All 1,830 tests passed. One WebKit phone timeout did not recur in the full rerun or five isolated runs. Check for unexpected drawer dismissal when opening Exercise information on physical Safari.

## Final review · 20 December 2026

The [final audit](../EXERCISE_GUIDANCE.md#final-review-pass--20-december-2026) supersedes earlier totals. Both launch languages render guidance for 986 records. The refreshed preview passed the browser spot checks. All 1,850 tests and 12 browser smoke checks passed. The previous preview remains separate from the current URL. Neither preview changes production.

For independent review, use the [technique groups](../EXERCISE_GUIDANCE.md#current-review-queue) and [source records](../EXERCISE_GUIDANCE.md#records-needing-credit-review). Record the reviewer, qualifications or permission source, dates, exercise and image IDs and remaining exceptions. Keep the corresponding gates open until evidence is attached.

## Merge readiness · 20 December 2026

The hosted checks on fe0afc0 passed with and without a key. For each release candidate record the commit and preview URL on [PR #119](https://github.com/Linkohh/fit-wizardly/pull/119). Open Push-Up and check for zero demo requests before Load demo. Confirm playback, then switch to Plank and confirm a fresh choice. With no key, expect 204 and readable instructions.

Lane A disclosure work covers the request, provider, IP address, optional use and credit in Legal.tsx and the locale files. The existing draft policy still needs its broader launch confirmations. Lane F export work adds exerciseDemonstrations to the version 3 JSON. This constant describes the service for everyone. It cannot establish whether a person loaded a demonstration. No consent flag is persisted or restored. Run npm run test:run -- Legal.test dataExport dataImport localeParity to verify.

### Evidence to record

| Check | Required evidence |
| --- | --- |
| Technique and equipment | Qualified reviewer, date, commit, IDs reviewed, corrections and decision |
| Translation and attribution | Reviewer, date, language, IDs and contributor decisions from the tracker |
| Media | Reviewer, date, IDs, motion match, source, licence or permission, credit and exclusions |
| iPhone Safari and Android WebView | Tester, date, device, OS, build, drawer, controls, favorites, navigation, slow network and broken photo results |
| VoiceOver and TalkBack | Record each platform separately. Check labels, reading order, one loading announcement and return to the opening card. |

Use the release rows in the [live tracker](../EXERCISE_GUIDANCE.md#remaining-release-checks) to record results. Merging app changes into preview_b starts Android tester publication.
