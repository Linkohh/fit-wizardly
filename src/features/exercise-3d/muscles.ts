/**
 * Maps 3D player muscle labels (from `catalog.json`) and WGER/legacy muscle
 * labels to FitWizard canonical anatomy keys used across `src/data/anatomyPaths.ts`
 * and `src/features/exercise-library/media.ts`.
 */
const MUSCLE_SYNONYMS_TO_ANATOMY_KEYS: Readonly<Record<string, readonly string[]>> = {
  chest: ['chest'],
  pectorals: ['chest'],
  'pectoralis major': ['chest'],
  'front delts': ['front_deltoid'],
  'front deltoid': ['front_deltoid'],
  'front deltoids': ['front_deltoid'],
  'anterior deltoid': ['front_deltoid'],
  'anterior deltoids': ['front_deltoid'],
  'side delts': ['side_deltoid'],
  'side deltoid': ['side_deltoid'],
  'side deltoids': ['side_deltoid'],
  'lateral deltoid': ['side_deltoid'],
  'lateral deltoids': ['side_deltoid'],
  'rear delts': ['rear_deltoid'],
  'rear deltoid': ['rear_deltoid'],
  'rear deltoids': ['rear_deltoid'],
  'posterior deltoid': ['rear_deltoid'],
  'posterior deltoids': ['rear_deltoid'],
  shoulders: ['front_deltoid', 'side_deltoid', 'rear_deltoid'],
  deltoids: ['front_deltoid', 'side_deltoid', 'rear_deltoid'],
  biceps: ['biceps'],
  'biceps brachii': ['biceps'],
  brachialis: ['biceps', 'forearms'],
  triceps: ['triceps'],
  'triceps brachii': ['triceps'],
  forearms: ['forearms'],
  core: ['abs'],
  abs: ['abs'],
  abdominals: ['abs'],
  'rectus abdominis': ['abs'],
  'transverse abdominis': ['abs'],
  obliques: ['obliques'],
  'obliquus externus abdominis': ['obliques'],
  quads: ['quads'],
  quadriceps: ['quads'],
  quadricep: ['quads'],
  'quadriceps femoris': ['quads'],
  'hip flexor': ['hip_flexors'],
  'hip flexors': ['hip_flexors'],
  adductors: ['adductors'],
  abductors: ['glutes'],
  'upper back': ['upper_back'],
  rhomboids: ['upper_back'],
  lats: ['lats'],
  lat: ['lats'],
  'latissimus dorsi': ['lats'],
  'lower back': ['lower_back'],
  erectors: ['lower_back'],
  'erector spinae': ['lower_back'],
  glutes: ['glutes'],
  glute: ['glutes'],
  'gluteus maximus': ['glutes'],
  'gluteus medius': ['glutes'],
  hamstrings: ['hamstrings'],
  'biceps femoris': ['hamstrings'],
  calves: ['calves'],
  calf: ['calves'],
  gastrocnemius: ['calves'],
  soleus: ['calves'],
  tibialis: ['calves'],
  'tibialis anterior': ['calves'],
  traps: ['traps'],
  trapezius: ['traps'],
  neck: ['neck'],
  serratus: ['chest', 'obliques'],
  'serratus anterior': ['chest', 'obliques'],
};

function normalizeLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mapMotionMuscleToAnatomyKeys(muscleName: string): string[] {
  const keys = MUSCLE_SYNONYMS_TO_ANATOMY_KEYS[normalizeLabel(muscleName)];
  return keys ? [...keys] : [];
}

/**
 * Resolves a library muscle badge label (e.g. "Quadriceps", "Pectorals",
 * "Anterior deltoid") to the 1-based muscle index (`1..motionMuscles.length`)
 * used by `ExercisePlayer.select(index)`, or `null` if that muscle is not
 * painted on the 3D clip.
 */
export function findMatchingMotionMuscleIndex(
  exerciseMuscleLabel: string,
  motionMuscles: readonly { name: string }[]
): number | null {
  const normalizedTarget = normalizeLabel(exerciseMuscleLabel);
  if (!normalizedTarget) return null;

  // 1. Exact normalized label match first (e.g., "Chest" -> "Chest").
  const exactIdx = motionMuscles.findIndex(
    (muscle) => normalizeLabel(muscle.name) === normalizedTarget
  );
  if (exactIdx >= 0) {
    return exactIdx + 1;
  }

  // 2. Canonical anatomy-key intersection (e.g., "Quadriceps femoris" -> ['quads'] <- "Quads").
  const targetKeys = new Set(mapMotionMuscleToAnatomyKeys(exerciseMuscleLabel));
  if (targetKeys.size === 0) {
    return null;
  }

  for (let i = 0; i < motionMuscles.length; i += 1) {
    const candidateKeys = mapMotionMuscleToAnatomyKeys(motionMuscles[i].name);
    if (candidateKeys.some((key) => targetKeys.has(key))) {
      return i + 1;
    }
  }

  return null;
}
