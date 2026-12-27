/**
 * Maps 3D player muscle labels (from `catalog.json`) to FitWizard anatomy keys
 * used across `src/data/anatomyPaths.ts` and `src/features/exercise-library/media.ts`.
 */
const MOTION_MUSCLE_TO_ANATOMY_KEYS: Readonly<Record<string, readonly string[]>> = {
  chest: ['chest'],
  'front delts': ['front_deltoid'],
  'front deltoid': ['front_deltoid'],
  'side delts': ['side_deltoid'],
  'side deltoid': ['side_deltoid'],
  'rear delts': ['rear_deltoid'],
  'rear deltoid': ['rear_deltoid'],
  shoulders: ['front_deltoid', 'side_deltoid', 'rear_deltoid'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearms'],
  core: ['abs'],
  abs: ['abs'],
  obliques: ['obliques'],
  quads: ['quads'],
  quadriceps: ['quads'],
  'hip flexors': ['hip_flexors'],
  adductors: ['adductors'],
  abductors: ['glutes'],
  'upper back': ['upper_back'],
  lats: ['lats'],
  'lower back': ['lower_back'],
  glutes: ['glutes'],
  hamstrings: ['hamstrings'],
  calves: ['calves'],
  tibialis: ['calves'],
  traps: ['traps'],
  neck: ['neck'],
};

function normalizeLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mapMotionMuscleToAnatomyKeys(muscleName: string): string[] {
  const keys = MOTION_MUSCLE_TO_ANATOMY_KEYS[normalizeLabel(muscleName)];
  return keys ? [...keys] : [];
}
