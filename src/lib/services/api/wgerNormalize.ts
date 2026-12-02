import type { NormalizedExercise, WgerExercise } from './types';

/** No imports from the app (no import.meta.env), so server functions can use this too. */

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, '').trim();
}

function getBestTranslation(exercise: WgerExercise) {
  return (
    exercise.translations?.find(
      (translation) => translation.language === 2 && translation.name.trim() !== ''
    ) ??
    exercise.translations?.find((translation) => translation.name.trim() !== '') ??
    null
  );
}

/** Reduces a full wger `exerciseinfo` record to the few fields search results need. */
export function normalizeWgerSearchResult(exercise: WgerExercise): NormalizedExercise {
  const translation = getBestTranslation(exercise);
  const name = translation?.name || exercise.name || `Exercise ${exercise.id}`;
  const description = translation?.description || exercise.description || '';

  return {
    id: `wger-${exercise.id}`,
    name,
    targetMuscles: [
      ...(exercise.muscles ?? []).map((muscle) => muscle.name_en || muscle.name),
      ...(exercise.muscles_secondary ?? []).map((muscle) => muscle.name_en || muscle.name),
    ],
    equipment: (exercise.equipment ?? []).map((item) => item.name),
    description: description ? stripHtml(description) : undefined,
    source: 'wger',
  };
}
