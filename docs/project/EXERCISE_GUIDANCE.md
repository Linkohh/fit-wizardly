# Guided exercises | live handoff

Keep this page open during work. Update rows on start, interruption and verification.
Log changes in UTC with actor, evidence and next action. Use Git history for exact diffs.
Done requires evidence. Review means implemented with checks outstanding. Blocked means a dependency is missing.

## Requirements and decisions

- Lincoln approved prioritizing demonstrations, concise steps, expandable detail and this running record. Keep existing selection and workout generation intact. No paid subscription.
- Codex chose on-demand CrossFitOS metadata via Vercel, a 4,000 daily request target and a reviewed ID list. No copying the provider library. Keep wger and local backup usable without credentials.
- Review the feature on `feature/exercise-guided-demonstrations` against `preview_b`. No production changes.

## Checklist

| Stage | Owner | Status (UTC, 19 Dec 2026) | Acceptance and evidence |
|---|---|---|---|
| 1 Prepare | Codex | Done 14:11 | Fresh preview_b f8b496b, npm ci, 262 baseline library/API tests passed |
| 2 Integrate | Codex | Active 14:11 | Shared dev/production endpoint, safe config, expiry, limits, failures and runbook |
| 3 Guide | Codex | Pending | Accessible playback and fallbacks, concise localized instructions, originals and secondary details |
| 4 Verify | Codex | Pending | Lint, types, build, Vitest, browser checks, screenshots and regressions |
| 5 Enable live | Key owner + reviewer | Blocked 14:11 | Configure private key, inspect clips and licenses, verify usage, exact matches and deployed playback |
| 6 Handoff | Codex | Pending | Record evidence, limitations, rollback and PR notes |
| 7 Release | Lincoln | Pending | Review changes, decide merge and deployment |

## Activity and next action

- 14:11 Codex preserved the pre-existing untracked AGENTS.md in /private/tmp/fit-guidance-4a7307ce/ before checkout. The branch supplies a tracked copy. No key found. Next implement API with fixtures and record configuration.

