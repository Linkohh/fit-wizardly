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
