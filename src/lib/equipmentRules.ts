import type { Constraint, Equipment, Exercise, ExperienceLevel, MovementPattern } from '@/types/fitness';

export const stations = [
  'leg_press_station',
  'leg_curl_station',
  'lying_curl_station',
  'leg_extension_station',
  'chest_press_station',
  'lat_station',
  'smith_station',
  'calf_station',
  'shoulder_station',
  'pec_station',
  'row_station',
] as const;
export const cableOptions = [
  'low_pulley',
  'high_pulley',
  'dual_pulley',
  'row_seat',
  'rope_handle',
  'bar_handle',
  'single_handle',
] as const;
export const extras = [...stations, ...cableOptions, 'incline_bench_support'] as const;
/** Gear that only holds you up: none of it adds a load. */
const SUPPORT_GEAR: ReadonlySet<Equipment> = new Set([
    'bodyweight',
    'pullup_bar',
    'bench',
    'incline_bench_support',
    'stability_ball',
    'ab_wheel',
]);

/** Whether a set of this move can be logged with no weight. Unknown gear keeps the weight required. */
export function isWeightOptional(equipment: readonly Equipment[] | undefined): boolean {
    return !!equipment?.length && equipment.every((item) => SUPPORT_GEAR.has(item));
}

export function expandEquipment(tools: Equipment[]) {
  const choices = new Set(tools);
  if (choices.has('machines')) stations.forEach((item) => choices.add(item));
  if (choices.has('cables')) cableOptions.forEach((item) => choices.add(item));
  if (choices.has('bench')) choices.add('incline_bench_support');
  return [...choices];
}
type Station = (typeof stations)[number];
export const isStation = (value: string): value is Station => stations.some((item) => item === value);

const rules = new Map<string, { equipment: Equipment[]; pattern: MovementPattern; family: string }>();

function register(pattern: MovementPattern, equipment: Equipment[], ids: string, family?: string) {
  for (const id of ids.split(' ')) {
    const tools: Equipment[] =
      id.includes('incline') && equipment.includes('bench')
        ? [...equipment, 'incline_bench_support']
        : equipment;
    rules.set(id, { equipment: tools, pattern, family: family ?? id });
  }
}

register(
  'horizontal_push',
  ['barbell', 'bench', 'squat_rack'],
  'bench_press wger:73 wger:2700 barbell_bench_press_medium_grip',
  'bench_press'
);
register(
  'horizontal_push',
  ['barbell', 'bench', 'squat_rack'],
  'incline_bench close_grip_barbell_bench_press'
);
register(
  'horizontal_push',
  ['dumbbells', 'bench'],
  'dumbbell_bench_press incline_dumbbell_press dumbbell_bench_press_with_neutral_grip'
);
register('horizontal_push', ['bodyweight'], 'push_up wger:1551', 'push_up');
register('horizontal_push', ['bodyweight'], 'wger:386 wger:1218 plyometric_push_up');
register('horizontal_push', ['chest_press_station'], 'machine_bench_press');
register('horizontal_push', ['smith_station', 'bench'], 'smith_machine_bench_press');
register('horizontal_push', ['kettlebells'], 'one_arm_kettlebell_floor_press');
register('horizontal_push', ['band', 'bench'], 'bench_press_with_bands');
register('horizontal_push', ['dumbbells', 'bench'], 'hammer_grip_incline_db_bench_press');
register('horizontal_push', ['bench'], 'incline_push_up decline_push_up');
register('vertical_push', ['kettlebells'], 'kettlebell_seated_press');
register('hinge', ['kettlebells'], 'kettlebell_one_legged_deadlift');
register('squat', ['kettlebells'], 'front_squats_with_two_kettlebells');
register('isolation', ['bodyweight'], 'isometric_neck_exercise_front_and_back isometric_neck_exercise_sides');
register(
  'isolation',
  ['dumbbells', 'bench'],
  'palms_down_dumbbell_wrist_curl_over_a_bench incline_dumbbell_flyes incline_hammer_curls'
);
register('isolation', ['dumbbells'], 'alternating_deltoid_raise');
register('isolation', ['ab_wheel'], 'ab_wheel');
register('isolation', ['stability_ball'], 'swiss_ball_stir_pot');
register('horizontal_push', ['stability_ball'], 'stability_ball_pushup');
register('isolation', ['mini_band'], 'banded_lateral_walk');
register('isolation', ['bodyweight'], 'wger:178', 'dead_bug');
register('isolation', ['bodyweight'], 'wger:1572', 'bird_dog_basic');
register('vertical_push', ['bodyweight'], 'wger:454', 'pike_pushup');
register('hinge', ['barbell'], 'wger:630');
register('hinge', ['kettlebells'], 'wger:1612');
register('horizontal_pull', ['barbell'], 'barbell_row barbell_rear_delt_row');
register('horizontal_pull', ['dumbbells', 'bench'], 'dumbbell_row');
register('horizontal_pull', ['dumbbells'], 'bent_over_two_dumbbell_row renegade_row');
register(
  'horizontal_pull',
  ['cables', 'low_pulley', 'row_seat'],
  'seated_cable_row seated_cable_rows wger:1117',
  'seated_cable_row'
);
register('horizontal_pull', ['cables', 'high_pulley', 'rope_handle'], 'face_pull face_pulls', 'face_pull');
register('horizontal_pull', ['row_station'], 'leverage_iso_row');
register('vertical_pull', ['lat_station'], 'lat_pulldown');
register('vertical_pull', ['pullup_bar'], 'pull_up chinup');
register('vertical_push', ['barbell', 'squat_rack'], 'overhead_press');
register('vertical_push', ['dumbbells'], 'dumbbell_shoulder_press');
register('vertical_push', ['bodyweight'], 'pike_pushup');
register('vertical_push', ['shoulder_station'], 'machine_shoulder_military_press');
register('vertical_push', ['band'], 'shoulder_press_with_bands');
register('squat', ['leg_press_station'], 'leg_press');
register('squat', ['smith_station'], 'smith_machine_squat');
register('squat', ['barbell', 'squat_rack'], 'squat front_squat');
register('squat', ['bodyweight'], 'bodyweight_squat squat_jump cossack_squat');
register('squat', ['band'], 'squats_with_bands');
register('squat', ['dumbbells'], 'goblet_squat');
register('hinge', ['barbell'], 'deadlift romanian_deadlift barbell_glute_bridge');
register('hinge', ['barbell', 'bench'], 'hip_thrust');
register('hinge', ['kettlebells'], 'kettlebell_swing wger:1003');
register('hinge', ['dumbbells'], 'single_leg_rdl wger:1652 wger:1370');
register('hinge', ['bodyweight'], 'glute_bridge');
register('hinge', ['band'], 'band_good_morning');
register('lunge', ['bodyweight'], 'walking_lunge split_squat crossover_reverse_lunge');
register('lunge', ['dumbbells', 'bench'], 'bulgarian_split_squat');
register('carry', ['dumbbells'], 'farmers_carry farmers_walk', 'farmers_carry');
register('rotation', ['bodyweight'], 'russian_twist_basic bicycle_crunch cross_body_crunch');
register(
  'isolation',
  ['bodyweight'],
  'plank crunch dead_bug side_plank heel_touches hollow_body_hold bird_dog_basic bent_knee_hip_raise'
);
register('isolation', ['barbell'], 'barbell_curl barbell_shrug');
register(
  'isolation',
  ['dumbbells'],
  'dumbbell_curl hammer_curl lateral_raise frontal_raise overhead_tricep_extension'
);
register('isolation', ['dumbbells', 'bench'], 'alternate_incline_dumbbell_curl');
register('isolation', ['cables', 'dual_pulley', 'single_handle'], 'cable_fly cable_rear_delt_fly');
register('isolation', ['cables', 'high_pulley', 'bar_handle'], 'tricep_pushdown');
register('isolation', ['cables', 'high_pulley', 'rope_handle'], 'cable_crunch');
register('isolation', ['cables', 'low_pulley', 'bar_handle'], 'cable_shrugs');
register('isolation', ['cables', 'high_pulley', 'single_handle'], 'cable_one_arm_tricep_extension');
register('isolation', ['band'], 'band_pull_apart lateral_raise_with_bands clamshells calf_raises_with_bands');
register('isolation', ['pullup_bar'], 'hanging_leg_raise');
register('isolation', ['leg_curl_station'], 'seated_leg_curl');
register('isolation', ['lying_curl_station'], 'leg_curl');
register('isolation', ['leg_extension_station'], 'leg_extensions');
register('isolation', ['calf_station'], 'seated_calf_raise');
register('isolation', ['pec_station'], 'butterfly');

const targets: Record<string, Exercise['primaryMuscles']> = {
  face_pull: ['rear_deltoid', 'upper_back'],
  farmers_carry: ['forearms', 'traps'],
  clamshells: ['glutes'],
  banded_lateral_walk: ['glutes'],
  band_pull_apart: ['rear_deltoid', 'upper_back'],
  barbell_rear_delt_row: ['rear_deltoid', 'upper_back'],
  cable_rear_delt_fly: ['rear_deltoid'],
  crossover_reverse_lunge: ['quads', 'glutes'],
  lateral_raise_with_bands: ['side_deltoid'],
  alternating_deltoid_raise: ['front_deltoid', 'side_deltoid'],
  dead_bug: ['abs'],
  bird_dog_basic: ['lower_back', 'glutes', 'abs'],
  isometric_neck_exercise_front_and_back: ['neck'],
  isometric_neck_exercise_sides: ['neck'],
  palms_down_dumbbell_wrist_curl_over_a_bench: ['forearms'],
  renegade_row: ['upper_back', 'lats'],
  bench_press_with_bands: ['chest'],
  kettlebell_one_legged_deadlift: ['glutes', 'hamstrings'],
  front_squats_with_two_kettlebells: ['quads', 'glutes'],
  incline_push_up: ['chest'],
  decline_push_up: ['chest'],
};

function restrictions(
  exercise: Exercise,
  rule: { pattern: MovementPattern; family: string; equipment: Equipment[] }
) {
  const flags = new Set(exercise.contraindications);
  const { pattern, family, equipment } = rule;
  if (pattern === 'vertical_push' || pattern === 'vertical_pull' || family === 'overhead_tricep_extension')
    flags.add('no_overhead');
  if (pattern.endsWith('push') || pattern === 'vertical_pull' || family.includes('fly'))
    flags.add('shoulder_injury');
  if (pattern === 'squat' || pattern === 'lunge' || family === 'leg_extensions') flags.add('knee_injury');
  if (pattern === 'hinge' || pattern === 'rotation') flags.add('back_injury');
  if (pattern === 'rotation') flags.add('no_rotation');
  if (
    ['squat', 'hinge', 'vertical_push', 'horizontal_pull'].includes(pattern) &&
    equipment.includes('barbell')
  )
    flags.add('no_heavy_spinal_load');
  if (family.includes('jump') || family.includes('plyometric')) {
    flags.add('no_jumping');
    flags.add('no_impact');
  }
  if (family.includes('single_leg') || family.includes('one_legged') || pattern === 'lunge')
    flags.add('balance_issues');
  if (family.includes('neck')) flags.add('neck_injury');
  if (family.includes('push_up') || family === 'push_up' || family === 'wger:386' || family === 'wger:1218')
    flags.add('wrist_injury');
  return [...flags];
}

export function checkedExercise(exercise: Exercise) {
  return exercise.source === 'custom' ? exercise : applyEquipmentRules(exercise);
}

// A provider can rename or repurpose an ID during a refresh. Recheck changed variants.
const reviewedProviderNames: Record<string, string> = {
  'wger:73': 'Bench Press',
  'wger:178': 'Deadbug',
  'wger:386': 'Diamond push ups',
  'wger:454': 'Pike Push Ups',
  'wger:630': 'Sumo Deadlift',
  'wger:1003': 'Kettlebell deadlifts',
  'wger:1117': 'Seated Cable Row',
  'wger:1218': 'knee push-ups',
  'wger:1370': 'Dumbbell Deadlift',
  'wger:1551': 'Push-Up',
  'wger:1572': 'Bird Dog',
  'wger:1612': 'kettlebell sumo deadlift',
  'wger:1652': 'Dumbbell Romanian Deadlift',
  'wger:2700': 'Bench Press (Custom)',
};
export function applyEquipmentRules(exercise: Exercise): Exercise {
  const rule = rules.get(exercise.id);
  if (!rule || (exercise.source === 'wger' && reviewedProviderNames[exercise.id] !== exercise.name))
    return { ...exercise, needsReview: true };
  const primaryMuscles = targets[rule.family] ?? exercise.primaryMuscles;
  const result: Exercise = {
    ...exercise,
    primaryMuscles,
    secondaryMuscles: exercise.secondaryMuscles.filter((item) => !primaryMuscles.includes(item)),
    contraindications: restrictions(exercise, rule),
    equipment: rule.equipment,
    patterns: [rule.pattern],
    canonicalId: rule.family,
    needsReview: false,
  };
  if (rule.family === 'seated_cable_row')
    return { ...result, primaryMuscles: ['upper_back', 'lats'], secondaryMuscles: ['biceps'] };
  if (rule.family === 'push_up')
    return { ...result, primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'front_deltoid', 'abs'] };
  return result;
}

export function movementId(exercise: Pick<Exercise, 'id' | 'canonicalId'>) {
  return rules.get(exercise.id)?.family ?? exercise.canonicalId ?? exercise.id;
}

export function missingSetup(tools: Equipment[]) {
  if (tools.includes('machines') && !tools.some(isStation)) return 'machines';
  if (tools.includes('cables') && !cableOptions.some((item) => tools.includes(item))) return 'cables';
  return null;
}

export function matchesSetup(
  exercise: Exercise,
  available?: readonly string[],
  constraints: readonly Constraint[] = [],
  level?: ExperienceLevel
) {
  if (exercise.source && exercise.source !== 'custom' && !rules.has(exercise.id)) return false;
  if (exercise.needsReview || !exercise.equipment.length || exercise.equipment.includes('other'))
    return false;
  if (exercise.contraindications?.some((item) => constraints.includes(item))) return false;
  if (level && level !== 'advanced' && ['Advanced', 'Elite'].includes(exercise.difficulty ?? ''))
    return false;
  return !available || exercise.equipment.every((item) => item === 'bodyweight' || available.includes(item));
}

export function sameMovement(a: Exercise, b: Exercise) {
  return (
    a.primaryMuscles.some((m) => b.primaryMuscles.includes(m)) &&
    a.patterns.some((p) => b.patterns.includes(p) && p !== 'isolation')
  );
}
