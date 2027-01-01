import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEGACY_EXERCISES_FILE, WGER_SNAPSHOT_FILE } from '@/features/exercise-library/snapshotVersion';
import { adaptExerciseLibraryRecordsToExercises } from '@/features/exercise-library/exerciseAdapter';
import type { Exercise, WizardSelections } from '@/types/fitness';
import { usePlanStore } from '@/stores/planStore';
import { sanitizeActiveWorkout } from '@/stores/planStore.persistence';
import { generatePlanFromExercises } from './planGenerator';
import {
  expandEquipment,
  missingSetup,
  applyEquipmentRules,
  matchesSetup,
  movementId,
  stations,
} from './equipmentRules';
import { canReplace, swapInSession } from './workoutSwap';
import { isWeightOptional } from './equipmentRules';
import { suggestExercisesFromExercises } from './suggestExercises';

const read = (file: string) => JSON.parse(readFileSync('public/exercise-data/' + file, 'utf8'));
const legacy: Exercise[] = read(LEGACY_EXERCISES_FILE);
const records = read(WGER_SNAPSHOT_FILE).records;
const catalog = [...legacy, ...adaptExerciseLibraryRecordsToExercises(records)].map(applyEquipmentRules);
function find(id: string) {
  const result = catalog.find((item) => item.id === id);
  if (!result) throw new Error(id);
  return result;
}
const selections: WizardSelections = {
  firstName: '',
  lastName: '',
  personalGoalNote: '',
  coachNotes: '',
  isTrainer: false,
  goal: 'hypertrophy',
  experienceLevel: 'intermediate',
  equipment: ['bench', 'barbell', 'cables', 'squat_rack', 'dumbbells', ...stations],
  targetMuscles: ['chest', 'lats', 'upper_back'],
  constraints: [],
  daysPerWeek: 3,
  sessionDuration: 60,
};
const press = { exercise: find('bench_press'), reps: '6-12', sets: 3, rir: 2, restSeconds: 60 };
describe('bundled equipment contracts', () => {
  it('only expands explicit presets and checks the selected station', () => {
    expect(missingSetup(['machines'])).toBe('machines');
    expect(missingSetup(['cables'])).toBe('cables');
    const full = expandEquipment(['machines', 'bench', 'cables']);
    expect(missingSetup(full)).toBeNull();
    expect(matchesSetup(find('face_pull'), full)).toBe(true);
    expect(
      matchesSetup(
        find('face_pull'),
        full.filter((item) => item !== 'rope_handle')
      )
    ).toBe(false);
    expect(matchesSetup(find('seated_cable_row'), full)).toBe(true);
  });

  it('requires every tool and treats unclear metadata as unavailable', () => {
    expect(matchesSetup(find('bench_press_with_bands'), ['band'])).toBe(false);
    expect(matchesSetup(find('bench_press'), ['barbell', 'bench'])).toBe(false);
    expect(matchesSetup(find('wger:1117'), ['bodyweight'])).toBe(false);
    expect(matchesSetup(find('wger:1117'), ['cables'])).toBe(false);
    expect(matchesSetup(find('wger:1117'), ['cables', 'low_pulley', 'row_seat'])).toBe(true);
    expect(matchesSetup(find('machine_bench_press'), ['machines', 'leg_press_station'])).toBe(false);
    expect(matchesSetup(find('machine_bench_press'), ['chest_press_station'])).toBe(true);
    expect(matchesSetup(find('leg_press'), ['leg_press_station'], ['knee_injury'])).toBe(false);
    expect(
      matchesSetup(applyEquipmentRules({ ...press.exercise, id: 'unreviewed' }), selections.equipment)
    ).toBe(false);
  });
  it('never promotes missing or unknown tools as bodyweight', () => {
    for (const exercise of catalog.filter((item) => item.needsReview))
      expect(matchesSetup(exercise, ['bodyweight'])).toBe(false);
    const suggestions = suggestExercisesFromExercises(catalog, {
      equipment: ['barbell'],
      muscles: ['chest'],
      limit: 100,
    });
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.some((item) => item.equipment.includes('bench'))).toBe(false);
  });
  it('keeps one seated cable row per workout and admits only known setups', () => {
    expect(
      new Set(['seated_cable_row', 'seated_cable_rows', 'wger:1117'].map((id) => movementId(find(id)))).size
    ).toBe(1);
    for (const day of generatePlanFromExercises(catalog, selections).workoutDays) {
      expect(day.exercises.length).toBeGreaterThan(0);
      const ids = day.exercises.map((item) => movementId(item.exercise));
      expect(new Set(ids).size).toBe(ids.length);
      expect(day.exercises.every((item) => matchesSetup(item.exercise, selections.equipment))).toBe(true);
    }
  });
  it('never substitutes a row and requires explicit consent for a push-up', () => {
    expect(canReplace(press, find('seated_cable_row'), selections, [], true)).toBe(false);
    expect(canReplace(press, find('push_up'), selections, [], false)).toBe(false);
    expect(canReplace(press, find('push_up'), selections, [], true)).toBe(true);
    expect(canReplace(press, find('push_up'), selections, ['push_up'], true)).toBe(false);
  });
  it('keeps completed work on the original lift and restores the replacement with no weight copied', () => {
    const active = swapInSession(
      {
        planId: 'p',
        dayName: 'A',
        dayIndex: 0,
        currentExerciseIndex: 0,
        currentSetIndex: 0,
        restTimerEndTime: null,
        startedAt: new Date(),
        exercises: [
          {
            exerciseId: press.exercise.id,
            exerciseName: press.exercise.name,
            sets: [1, 2, 3].map((setNumber) => ({
              setNumber,
              weight: 75,
              weightUnit: 'kg',
              reps: 8,
              rir: 2,
              completed: setNumber === 1,
            })),
          },
        ],
      },
      0,
      { ...press, exercise: find('push_up') },
      ['barbell']
    );
    const restored = sanitizeActiveWorkout(JSON.parse(JSON.stringify(active)));
    expect(restored?.priorSets?.[0].sets).toHaveLength(1);
    expect(restored?.priorSets?.[0].sets[0].weight).toBe(75);
    expect(restored?.replacements?.[0].exercise.id).toBe('push_up');
    expect(restored?.exercises[0].sets.map((set) => set.weight)).toEqual([0, 0]);
    expect(restored?.excluded).toEqual(['barbell']);
  });
});

describe('session changes', () => {
  it('supports temporary and permanent changes with guarded undo', () => {
    const plan = generatePlanFromExercises(catalog, selections);
    plan.workoutDays[0].exercises = [press];
    const store = usePlanStore.getState();
    store.setCurrentPlan(plan);
    store.startWorkout(plan.id, 0);
    const undo = store.swapExercise(0, 0, find('push_up'), {
      planId: plan.id,
      session: true,
      excluded: ['barbell'],
    });
    expect(usePlanStore.getState().activeWorkout?.exercises[0].exerciseId).toBe('push_up');
    expect(usePlanStore.getState().currentPlan).toBe(plan);
    expect(undo?.()).toBe(true);
    const reverse = store.swapExercise(0, 0, find('dumbbell_bench_press'), {
      planId: plan.id,
      session: true,
      permanent: true,
    });
    expect(usePlanStore.getState().currentPlan?.workoutDays[0].exercises[0].exercise.id).toBe(
      'dumbbell_bench_press'
    );
    store.cancelWorkout();
    expect(reverse?.()).toBe(false);
    store.clearCurrentPlan();
  });
});

describe('isWeightOptional', () => {
    it('is true when everything the move needs only holds you up', () => {
        for (const gear of [['bodyweight'], ['pullup_bar'], ['bench'], ['stability_ball'], ['ab_wheel'], ['bench', 'incline_bench_support']] as const) {
            expect(isWeightOptional(gear), gear.join()).toBe(true);
        }
    });

    it('is false when something adds load, or the gear is unknown', () => {
        const loaded = [['barbell', 'bench'], ['dumbbells'], ['band'], ['calf_station'], ['other']] as const;
        for (const gear of loaded) expect(isWeightOptional(gear), gear.join()).toBe(false);
        expect(isWeightOptional([])).toBe(false);
        expect(isWeightOptional(undefined)).toBe(false);
    });
});
