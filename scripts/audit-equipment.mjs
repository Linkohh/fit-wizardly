// Run with Node 24. Redirect stdout to keep a local, searchable review queue.
import { readFileSync } from 'node:fs';
import { applyEquipmentRules } from '../src/lib/equipmentRules.ts';
import {
  WGER_SNAPSHOT_FILE,
  LEGACY_EXERCISES_FILE,
} from '../src/features/exercise-library/snapshotVersion.ts';

function load(file) {
  return JSON.parse(readFileSync(new URL('../public/exercise-data/' + file, import.meta.url), 'utf8'));
}
const all = [...load(LEGACY_EXERCISES_FILE), ...load(WGER_SNAPSHOT_FILE).records];
const ids = new Set();
const movements = new Set();
let eligible = 0;
for (const raw of all) {
  if (ids.has(raw.id)) throw Error('Repeated source ID ' + raw.id);
  ids.add(raw.id);
  const exercise = applyEquipmentRules({
    ...raw,
    contraindications: raw.contraindications ?? [],
    secondaryMuscles: raw.secondaryMuscles ?? [],
  });
  const reasons = [];
  if (!raw.equipment.length) reasons.push('missing equipment');
  if (!raw.description?.trim()) reasons.push('missing instructions');
  if (!raw.primaryMuscles.length) reasons.push('missing targets');
  if (/bench press/i.test(raw.name) && !raw.equipment.some((tool) => /bench|machine/i.test(tool)))
    reasons.push('check bench');
  if (/cable/i.test(raw.name) && !raw.equipment.some((tool) => /cable/i.test(tool)))
    reasons.push('check cable');
  if (exercise.needsReview) reasons.push('no reviewed setup');
  else {
    if (
      !exercise.equipment.length ||
      !exercise.primaryMuscles.length ||
      !exercise.patterns.length ||
      exercise.equipment.includes('other')
    )
      throw Error('Incomplete setup ' + raw.id);
    eligible++;
    movements.add(exercise.canonicalId);
  }
  console.log(
    JSON.stringify({
      id: raw.id,
      name: raw.name,
      sourceTools: raw.equipment,
      sourceTargets: raw.primaryMuscles,
      status: exercise.needsReview ? 'review' : 'mapped',
      reasons,
      ...(!exercise.needsReview && {
        movement: exercise.canonicalId,
        tools: exercise.equipment,
        targets: exercise.primaryMuscles,
        pattern: exercise.patterns,
      }),
    })
  );
}
console.error(
  JSON.stringify({
    total: ids.size,
    mapped: eligible,
    canonical: movements.size,
    review: ids.size - eligible,
  })
);
