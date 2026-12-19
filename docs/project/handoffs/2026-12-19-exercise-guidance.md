# Handoff and PR draft · Guide exercise technique in the library

## Status
Local feature branch for preview_b. Lincoln provided a local key. Codex implemented and tested the pilot. See [tracking checklist and provider setup](../EXERCISE_GUIDANCE.md).

## What changed
The title no longer covers the illustration. 86 mapped looping demos, 12 three-angle holds, eight localized guides and 475 additional English descriptions with numbered steps help users follow the movement. Other exercises retain existing visuals with reformatted instructions. Workout selection and generation are unchanged.

## Contracts
GET /api/exercise-demo?id=wger:1551 uses a server-only key. The app receives only validated media metadata, expiry and credit. No schema migration. See the tracker for fallback status codes and quota behavior.

## How to test
Run npm ci and npm run dev. Open Exercises, check the three Plank angles, search Push-Up, test speed, positions, replay and pause, then open Full instructions. Check Exercise information for the original license. Test Dumbbell Goblet Squat for a static fallback. Repeat without the key after restarting Vite. Run the tracker checks and the exercise-library smoke and contrast specs. Attach the local before/after previews on publication.

## Not done and why
The tracker lists all 503 remaining records by priority. Start with the 24 missing or unusable descriptions and 44 over 400 characters.

Publication, Vercel environment changes and deployment await release review. Only local credentials were provided.

## For other lanes
Native reviewers should check video controls and device layouts. Localization reviewers should verify the eight guides against exercise source text.

## For Lane A
Record release notes and update the board upon integration. Retain attribution. Disable the server key to turn off external clips.

## New issues found
The vendor wraps results in data. The parser and fixtures now match. The provider's kettlebell squat is unsuitable for the dumbbell variant.

## Unverified
Deployed CSP, real devices, screen readers, load across multiple Vercel instances and coverage beyond the reviewed name matches.

## Questions for Lincoln
No outstanding implementation questions. Release and broader coverage remain separate decisions.
