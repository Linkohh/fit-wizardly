import { slugify } from '@/features/exercise-library/utils';
import { movementId } from '@/lib/equipmentRules';

/**
 * Hand-reviewed mapping from FitWizard exercise `id` or `slug` to pinned
 * 3D clip IDs in `catalog.json` (`cihataykas/talktofit-3d-exercises` @ f28f0b3).
 *
 * Candidates are suggested by `scripts/suggest-3d-motion-map.mjs` and approved
 * manually so ambiguous movements are never attached automatically.
 */
export const EXERCISE_3D_MOTION_MAP: Readonly<Record<string, string>> = {
  // Squat & knee-dominant staples
  'wger:615': 'barbell-squat',
  'wger:1747': 'smith-machine-squat',
  'wger:203': 'dumbbell-goblet-squat',
  'wger:456': 'pistol-squat',
  'wger:1407': 'cossack-squat',
  'wger:1408': 'wall-sit',
  'wger:1935': 'belt-squat',
  'wger:371': 'machine-leg-press',
  'wger:2677': 'single-leg-press',
  'wger:369': 'machine-leg-extension',
  'wger:2709': 'machine-leg-extension',
  'wger:1706': 'bulgarian-split-squat',
  'wger:2750': 'bulgarian-split-squat',
  'wger:984': 'forward-lunge',
  'wger:205': 'dumbbell-alternating-forward-lunge',
  'wger:206': 'dumbbell-walking-lunges',
  'wger:802': 'barbell-walking-lunge',

  // Hinge & posterior chain staples
  'wger:184': 'barbell-deadlift',
  'wger:189': 'deficit-deadlift',
  'wger:630': 'sumo-deadlift',
  'wger:507': 'barbell-romanian-deadlift',
  'wger:1700': 'barbell-romanian-deadlift',
  'wger:2710': 'barbell-romanian-deadlift',
  'wger:1370': 'dumbbell-deadlift',
  'wger:960': 'kettlebell-swing',
  'wger:1612': 'kettlebell-sumo-deadlift',
  'wger:294': 'barbell-hip-thrust',
  'wger:2751': 'barbell-hip-thrust',
  'wger:1234': 'dumbbell-single-leg-hip-thrust',
  'wger:265': 'glute-bridge',
  'wger:1740': 'single-leg-glute-bridge',
  'wger:365': 'lying-leg-curl',
  'wger:366': 'seated-leg-curl',
  'wger:2708': 'seated-leg-curl',

  // Horizontal press staples
  'wger:73': 'barbell-bench-press',
  'wger:76': 'barbell-close-grip-bench-press',
  'wger:185': 'decline-barbell-bench-press',
  'wger:498': 'reverse-grip-barbell-bench-press',
  'wger:598': 'smith-machine-close-grip-bench-press',
  'wger:75': 'dumbbell-bench-press',
  'wger:537': 'dumbbell-incline-bench-press',
  'wger:186': 'dumbbell-decline-bench-press',
  'wger:1551': 'push-up',
  'wger:1964': 'wide-push-up',
  'wger:386': 'diamond-push-ups',
  'wger:1218': 'bodyweight-knee-push-ups',
  'wger:194': 'parallel-bar-dips',

  // Vertical press & shoulder staples
  'wger:566': 'barbell-overhead-press',
  'wger:567': 'standing-dumbbell-overhead-press',
  'wger:20': 'arnold-press',
  'wger:346': 'landmine-press',
  'wger:348': 'dumbbell-lateral-raise',
  'wger:2724': 'dumbbell-lateral-raise',
  'wger:1654': 'machine-lateral-raise',

  // Pull & back staples
  'wger:475': 'pull-ups',
  'wger:2715': 'pull-ups',
  'wger:1695': 'wide-grip-pull-up',
  'wger:1696': 'neutral-grip-pull-up',
  'wger:1510': 'neutral-grip-lat-pulldown',
  'wger:1972': 'single-arm-lat-pulldown',
  'wger:2722': 'single-arm-lat-pulldown',
  'wger:83': 'barbell-bent-over-row',
  'wger:1698': 'barbell-bent-over-row-overhand',
  'wger:84': 'underhand-barbell-row',
  'wger:1117': 'machine-seated-cable-row',
  'wger:1304': 'meadows-row',

  // Arms staples
  'wger:91': 'barbell-curl',
  'wger:92': 'dumbbell-curl',
  'wger:1931': 'dumbbell-curl',
  'wger:272': 'dumbbell-hammer-curl',
  'wger:204': 'dumbbell-incline-curl',
  'wger:202': 'dumbbell-concentration-curl',
  'wger:1465': 'spider-curl',
  'wger:1493': 'bayesian-curl',
  'wger:1683': 'zottman-curl',
  'wger:51': 'barbell-wrist-curl',
  'wger:660': 'cable-bar-pushdown',
  'wger:805': 'cable-bar-pushdown',
  'wger:1509': 'cable-tricep-kickback',

  // Core & stability staples
  'wger:458': 'front-plank-on-elbows',
  'wger:167': 'crunches',
  'wger:2704': 'crunches',
  'wger:1412': 'bicycle-crunches',
  'wger:1772': 'reverse-crunch',
  'wger:1194': 'pallof-press',
  'wger:1572': 'bird-dog',
  'wger:2753': 'bird-dog',
  'wger:2752': 'dead-bug',
  'wger:1529': 'toes-to-bar',

  // Legacy & bundled fallback slugs / IDs
  'barbell-squat': 'barbell-squat',
  'bodyweight-squat': 'bodyweight-squat',
  'front-squat': 'front-squat',
  'dumbbell-goblet-squat': 'dumbbell-goblet-squat',
  'bulgarian-split-squat': 'bulgarian-split-squat',
  'walking-lunge': 'walking-lunge',
  'glute-bridge': 'glute-bridge',
  'barbell-hip-thrust': 'barbell-hip-thrust',
  'barbell-deadlift': 'barbell-deadlift',
  'barbell-romanian-deadlift': 'barbell-romanian-deadlift',
  'kettlebell-swing': 'kettlebell-swing',
  'barbell-bench-press': 'barbell-bench-press',
  bench_press: 'barbell-bench-press',
  'dumbbell-bench-press': 'dumbbell-bench-press',
  dumbbell_bench_press: 'dumbbell-bench-press',
  'push-up': 'push-up',
  push_up: 'push-up',
  'pike-push-up': 'pike-push-up',
  'barbell-overhead-press': 'barbell-overhead-press',
  'dumbbell-lateral-raise': 'dumbbell-lateral-raise',
  'lat-pulldown': 'lat-pulldown',
  'inverted-row': 'inverted-row',
  'barbell-curl': 'barbell-curl',
  'dumbbell-curl': 'dumbbell-curl',
  'dumbbell-hammer-curl': 'dumbbell-hammer-curl',
  'standing-calf-raise': 'standing-calf-raise-machine',
  'rkc-plank': 'rkc-plank',
  'dead-bug': 'dead-bug',
  'bird-dog': 'bird-dog',
  'hollow-body-hold': 'hollow-body-hold',
  'pallof-press': 'pallof-press',

  // Movement families from `src/lib/equipmentRules.ts` (plan & logger exercises).
  // Only families with a clip of the same movement and equipment are listed.
  incline_bench: 'barbell-incline-bench-press',
  close_grip_barbell_bench_press: 'barbell-close-grip-bench-press',
  incline_dumbbell_press: 'dumbbell-incline-bench-press',
  dumbbell_bench_press_with_neutral_grip: 'neutral-grip-dumbbell-bench-press',
  smith_machine_bench_press: 'smith-machine-bench-press',
  machine_bench_press: 'machine-chest-press',
  incline_push_up: 'incline-push-up',
  decline_push_up: 'decline-push-up',
  barbell_row: 'barbell-bent-over-row',
  barbell_rear_delt_row: 'barbell-rear-delt-row',
  dumbbell_row: 'dumbbell-single-arm-row',
  bent_over_two_dumbbell_row: 'dumbbell-row-bilateral',
  seated_cable_row: 'machine-seated-cable-row',
  face_pull: 'cable-rope-face-pulls',
  lat_pulldown: 'lat-pulldown',
  pull_up: 'pull-ups',
  chinup: 'chin-ups',
  overhead_press: 'barbell-overhead-press',
  dumbbell_shoulder_press: 'standing-dumbbell-overhead-press',
  pike_pushup: 'pike-push-up',
  leg_press: 'machine-leg-press',
  smith_machine_squat: 'smith-machine-squat',
  squat: 'barbell-squat',
  front_squat: 'front-squat',
  bodyweight_squat: 'bodyweight-squat',
  cossack_squat: 'cossack-squat',
  squat_jump: 'jump-squats',
  goblet_squat: 'dumbbell-goblet-squat',
  deadlift: 'barbell-deadlift',
  romanian_deadlift: 'barbell-romanian-deadlift',
  hip_thrust: 'barbell-hip-thrust',
  barbell_glute_bridge: 'barbell-glute-bridge',
  kettlebell_swing: 'kettlebell-swing',
  single_leg_rdl: 'single-leg-dumbbell-romanian-deadlift',
  glute_bridge: 'glute-bridge',
  band_good_morning: 'band-good-morning',
  walking_lunge: 'walking-lunge',
  bulgarian_split_squat: 'bulgarian-split-squat',
  farmers_carry: 'dumbbell-farmer-carry',
  russian_twist_basic: 'bodyweight-russian-twist',
  bicycle_crunch: 'bicycle-crunches',
  plank: 'front-plank-on-elbows',
  crunch: 'crunches',
  dead_bug: 'dead-bug',
  bird_dog_basic: 'bird-dog',
  hollow_body_hold: 'hollow-body-hold',
  barbell_curl: 'barbell-curl',
  barbell_shrug: 'barbell-shrug',
  dumbbell_curl: 'dumbbell-curl',
  hammer_curl: 'dumbbell-hammer-curl',
  lateral_raise: 'dumbbell-lateral-raise',
  tricep_pushdown: 'cable-bar-pushdown',
  cable_crunch: 'kneeling-cable-crunch',
  hanging_leg_raise: 'hanging-leg-raise',
  seated_leg_curl: 'seated-leg-curl',
  leg_curl: 'lying-leg-curl',
  leg_extensions: 'machine-leg-extension',
  seated_calf_raise: 'seated-calf-raise',
  butterfly: 'machine-pec-fly',
  clamshells: 'banded-clamshell',
};

/** The parts of a library record or a plan exercise that identify its movement. */
export interface Exercise3DRef {
  id: string;
  name?: string;
  slug?: string;
  canonicalId?: string;
}

function lookup(key: string): string | null {
  return Object.prototype.hasOwnProperty.call(EXERCISE_3D_MOTION_MAP, key)
    ? EXERCISE_3D_MOTION_MAP[key]
    : null;
}

/** Resolves by exercise `id`, then movement family, then slug or slugified name. */
export function resolveExercise3DMotionId(
  exercise: Exercise3DRef | null | undefined
): string | null {
  if (!exercise) return null;
  return (
    lookup(exercise.id) ??
    lookup(movementId(exercise)) ??
    lookup(exercise.slug ?? slugify(exercise.name ?? ''))
  );
}
