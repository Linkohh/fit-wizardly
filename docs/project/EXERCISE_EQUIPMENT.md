# Exercise equipment accuracy

## Audit and release status

The bundled sources on beta commit `ef842dc` contain 986 wger and 956 legacy records. Running `node scripts/audit-equipment.mjs > /tmp/equipment-audit.jsonl` under Node 24 produces one review row per source ID. The summary goes to stderr. This is a metadata audit. The script cannot judge lifting technique or verify video contents.

| Source | Explicit setup | Review queue |
|---|---:|---:|
| wger | 14 | 972 |
| Legacy | 105 | 851 |
| Total | 119 | 1,823 |

The mapped entries represent 108 canonical movements before filters. The smaller candidate pool can reduce variety or leave a muscle without a compatible option. Review the queue before a wider release. Prioritize common home setups and muscles that have few options. A new or unmapped entry remains available to browse. Never treat absent or unknown equipment as bodyweight.

The source audit flags 229 missing equipment lists, 160 missing primary targets, 23 missing descriptions, 22 possible missing benches and five possible missing cable requirements. Flags overlap. A flag indicates something to inspect, not proof of an error.

## How matching works

The planner adapter maps Cable Machine to cables. Previously 98 cable-only records could become bodyweight and 11 more lost a cable requirement. The repository applies explicit requirements, target corrections and aliases. For example, seated_cable_rows, seated_cable_row and wger:1117 share one movement. The planner picks one per day. Preserved IDs keep log history readable.

Full Gym expands to standard supported stations, cable attachments and adjustable bench capability. Individual equipment cards let users specify what is present. A bench alone does not imply an adjustable incline. A barbell bench press requires the rack option, which represents bar supports. Bodyweight movements remain available. The selector uses existing wizard persistence.

Plan swaps change the plan. Logger swaps default to this session. A user can opt into updating the plan and exclude equipment for the rest of a session. Exclusions restrict replacements and flag affected upcoming exercises. Completed sets stay with the original lift, and remaining sets start with no copied weight. Undo expires after subsequent session or plan changes. Saved plans are checked when displayed. Old records are never bulk rewritten.

## Adding a movement

1. Read the source name, setup, instructions and media. Confirm the exact tool, attachment, bench position and movement. If the source is ambiguous, leave it in review.
2. Register the ID in the equipment rules, add any target and restriction corrections, and group only equivalent variants. For a provider ID check the name guard as well. Keep different setups distinct.
3. Check that display, tips and demonstration agree. The plan uses explicit demo IDs only. Keep the guide text when no exact demo is available. Translations belong in all four locale files.
4. Run the audit, the equipment rule tests and the mobile lifter loop. Exercise the missing-tool path and verify that completing a set, swapping, reloading and finishing preserve the correct log.

## Known limits

The source data does not establish every injury limitation. Human review of the remaining movements and visual verification of external media are outstanding. Previously saved duplicate rows are retained. Some older selections require reselecting machine or cable details. The catalog remains local-first. Demo playback requires network access and user initiation.
