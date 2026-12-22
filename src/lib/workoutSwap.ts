import type { ActiveWorkout } from '@/stores/planStore.types';
import type { Exercise, ExercisePrescription, WizardSelections } from '@/types/fitness';
import { determineOptPhase, getPhaseConfig } from './phaseMapper';
import { matchesSetup, movementId, sameMovement } from './equipmentRules';

export function canReplace(
  current: ExercisePrescription,
  next: Exercise,
  selections: WizardSelections,
  used: string[],
  broader: boolean
) {
  if (!matchesSetup(next, selections.equipment, selections.constraints, selections.experienceLevel))
    return false;
  if (used.includes(movementId(next)) || movementId(current.exercise) === movementId(next)) return false;
  if (
    current.supersetGroup != null &&
    (next.type !== current.exercise.type || next.stabilityLevel !== current.exercise.stabilityLevel)
  )
    return false;
  if (!next.primaryMuscles.some((m) => current.exercise.primaryMuscles.includes(m))) return false;
  const sameTools =
    next.equipment[0] === current.exercise.equipment[0] ||
    (next.equipment.includes('bench') && current.exercise.equipment.includes('bench'));
  return (
    broader ||
    (sameTools &&
      (sameMovement(current.exercise, next) ||
        (next.patterns.includes('isolation') && current.exercise.patterns.includes('isolation'))))
  );
}

export function replacePrescription(
  current: ExercisePrescription,
  exercise: Exercise,
  selections: WizardSelections
): ExercisePrescription {
  const phase = getPhaseConfig(
    selections.optPhase ?? determineOptPhase(selections.goal, selections.experienceLevel)
  );
  const paired = current.supersetGroup != null;
  return {
    exercise,
    sets: Math.min(current.sets, phase.sets),
    rir: current.rir,
    supersetGroup: current.supersetGroup,
    tempo: paired ? current.tempo : phase.tempo,
    restSeconds: paired ? current.restSeconds : phase.rest,
    reps: paired ? current.reps : phase.reps,
  };
}

/** Movements a day already uses, including this session's replacements. */
export function usedMovements(
  day: ExercisePrescription[],
  replacements: ActiveWorkout['replacements'] = {}
): string[] {
  return [...day, ...Object.values(replacements)].map((item) => movementId(item.exercise));
}

export function swapInSession(
  active: ActiveWorkout,
  index: number,
  replacement: ExercisePrescription,
  excluded: string[]
): ActiveWorkout {
  const original = active.exercises[index];
  const completed = original.sets.filter((set) => set.completed);
  const remaining = original.sets.filter((set) => !set.completed).slice(0, replacement.sets);
  if (!remaining.length) return active;
  const log = {
    exerciseId: replacement.exercise.id,
    exerciseName: replacement.exercise.name,
    skipped: false,
    sets: remaining.map((set, i) => ({
      setNumber: i + 1,
      weightUnit: set.weightUnit,
      weight: 0,
      reps: 0,
      completed: false,
      rir: replacement.rir,
    })),
  };
  const prior = active.priorSets ?? [];
  return {
    ...active,
    excluded,
    priorSets: completed.length ? [...prior, { ...original, sets: completed }] : prior,
    replacements: { ...active.replacements, [index]: { ...replacement, sets: remaining.length } },
    exercises: active.exercises.map((item, i) => (i === index ? log : item)),
  };
}
