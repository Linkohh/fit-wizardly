import { describe, expect, it } from 'vitest';
import { EXERCISE_3D_MOTION_MAP, resolveExercise3DMotionId } from '../motionMap';
import { findMatchingMotionMuscleIndex, mapMotionMuscleToAnatomyKeys } from '../muscles';
import pinnedCatalogIds from './fixtures/pinnedMotionCatalogIds.json';

describe('EXERCISE_3D_MOTION_MAP', () => {
  it('maps every entry to a valid clip ID in the pinned 3D catalog snapshot', () => {
    const validIds = new Set(pinnedCatalogIds);
    const entries = Object.entries(EXERCISE_3D_MOTION_MAP);

    expect(entries.length).toBeGreaterThanOrEqual(30);

    const invalid = entries.filter(([, motionId]) => !validIds.has(motionId));
    expect(invalid).toEqual([]);
  });

  it('resolves by record ID first, then slug, and returns null when unmapped', () => {
    expect(resolveExercise3DMotionId({ id: 'wger:615', slug: 'squats-615' })).toBe('barbell-squat');
    expect(resolveExercise3DMotionId({ id: 'custom:1', slug: 'barbell-bench-press' })).toBe(
      'barbell-bench-press'
    );
    expect(resolveExercise3DMotionId({ id: 'wger:999999', slug: 'unknown-lift' })).toBeNull();
    expect(resolveExercise3DMotionId(null)).toBeNull();
  });
});

describe('resolveExercise3DMotionId for plan and logger exercises', () => {
  const families: ReadonlyArray<[string, string]> = [
    ['bench_press', 'barbell-bench-press'],
    ['incline_bench', 'barbell-incline-bench-press'],
    ['close_grip_barbell_bench_press', 'barbell-close-grip-bench-press'],
    ['dumbbell_bench_press', 'dumbbell-bench-press'],
    ['incline_dumbbell_press', 'dumbbell-incline-bench-press'],
    ['push_up', 'push-up'],
    ['barbell_row', 'barbell-bent-over-row'],
    ['barbell_rear_delt_row', 'barbell-rear-delt-row'],
    ['dumbbell_row', 'dumbbell-single-arm-row'],
    ['bent_over_two_dumbbell_row', 'dumbbell-row-bilateral'],
    ['seated_cable_row', 'machine-seated-cable-row'],
    ['face_pull', 'cable-rope-face-pulls'],
    ['lat_pulldown', 'lat-pulldown'],
    ['pull_up', 'pull-ups'],
    ['chinup', 'chin-ups'],
    ['overhead_press', 'barbell-overhead-press'],
    ['dumbbell_shoulder_press', 'standing-dumbbell-overhead-press'],
    ['pike_pushup', 'pike-push-up'],
    ['leg_press', 'machine-leg-press'],
    ['smith_machine_squat', 'smith-machine-squat'],
    ['squat', 'barbell-squat'],
    ['front_squat', 'front-squat'],
    ['bodyweight_squat', 'bodyweight-squat'],
    ['cossack_squat', 'cossack-squat'],
    ['goblet_squat', 'dumbbell-goblet-squat'],
    ['deadlift', 'barbell-deadlift'],
    ['romanian_deadlift', 'barbell-romanian-deadlift'],
    ['hip_thrust', 'barbell-hip-thrust'],
    ['kettlebell_swing', 'kettlebell-swing'],
    ['single_leg_rdl', 'single-leg-dumbbell-romanian-deadlift'],
    ['glute_bridge', 'glute-bridge'],
    ['band_good_morning', 'band-good-morning'],
    ['wger:1218', 'bodyweight-knee-push-ups'],
  ];

  it.each(families)('maps the %s movement family', (id, motionId) => {
    expect(resolveExercise3DMotionId({ id, name: 'Unrelated name' })).toBe(motionId);
  });

  it('follows the movement family for a provider or catalog variant', () => {
    expect(resolveExercise3DMotionId({ id: 'wger:2700', name: 'Bench Press (Custom)' })).toBe(
      'barbell-bench-press'
    );
    expect(
      resolveExercise3DMotionId({ id: 'custom:9', canonicalId: 'face_pull', name: 'My pull' })
    ).toBe('cable-rope-face-pulls');
  });

  it('falls back to the slugified name when there is no slug', () => {
    expect(resolveExercise3DMotionId({ id: 'custom:2', name: 'Barbell Bench Press' })).toBe(
      'barbell-bench-press'
    );
  });

  it('never treats object prototype names as mapped clips', () => {
    expect(resolveExercise3DMotionId({ id: 'constructor', name: 'toString' })).toBeNull();
  });
});

describe('reviewed catalog coverage', () => {
  it('maps at least 250 exercise ids', () => {
    expect(Object.keys(EXERCISE_3D_MOTION_MAP).length).toBeGreaterThanOrEqual(250);
  });

  it.each([
    ['wger:591', 'sit-up'],
    ['wger:222', 'cable-rope-face-pulls'],
    ['wger:1270', 'cable-low-to-high-fly'],
    ['dumbbell_floor_press', 'floor-press'],
    ['preacher_curl', 'ez-bar-preacher-curl'],
  ])('resolves the second matching pass entry %s', (id, motionId) => {
    expect(resolveExercise3DMotionId({ id, name: 'Unrelated name' })).toBe(motionId);
  });

  it('uses a barbell clip for the barbell floor press', () => {
    expect(resolveExercise3DMotionId({ id: 'floor_press', name: 'Floor Press' })).toBe(
      'barbell-floor-press'
    );
  });

  it.each([
    ['wger:1392', 'Good Morning'],
    ['squat_with_bands', 'Squat with Bands'],
    ['wger:1638', 'Barbell Clean and press'],
  ])('leaves %s unmapped because its equipment does not match the clip', (id, name) => {
    expect(resolveExercise3DMotionId({ id, name })).toBeNull();
  });
});

describe('mapMotionMuscleToAnatomyKeys', () => {
  it('maps 3D catalog muscle labels to FitWizard anatomy keys', () => {
    expect(mapMotionMuscleToAnatomyKeys('Quads')).toEqual(['quads']);
    expect(mapMotionMuscleToAnatomyKeys('Front Delts')).toEqual(['front_deltoid']);
    expect(mapMotionMuscleToAnatomyKeys('Side Delts')).toEqual(['side_deltoid']);
    expect(mapMotionMuscleToAnatomyKeys('Rear Delts')).toEqual(['rear_deltoid']);
    expect(mapMotionMuscleToAnatomyKeys('Core')).toEqual(['abs']);
    expect(mapMotionMuscleToAnatomyKeys('Tibialis')).toEqual(['calves']);
    expect(mapMotionMuscleToAnatomyKeys('Unknown Muscle')).toEqual([]);
  });

  it('matches WGER and legacy muscle badge labels to 1-based 3D clip muscle indices', () => {
    const clipMuscles = [
      { name: 'Chest' },
      { name: 'Front Delts' },
      { name: 'Triceps' },
    ];

    expect(findMatchingMotionMuscleIndex('Pectorals', clipMuscles)).toBe(1);
    expect(findMatchingMotionMuscleIndex('Anterior deltoid', clipMuscles)).toBe(2);
    expect(findMatchingMotionMuscleIndex('Triceps brachii', clipMuscles)).toBe(3);
    expect(findMatchingMotionMuscleIndex('Quadriceps femoris', clipMuscles)).toBeNull();
  });
});
