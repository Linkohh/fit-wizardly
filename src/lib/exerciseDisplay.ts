import { normalizeExerciseLibraryLocale } from '@/features/exercise-library/locales';
import type { Exercise } from '@/types/fitness';

/**
 * The exercise name in the user's language when we have one (wger ships names in
 * English, Spanish, German and Portuguese), otherwise the English name.
 * `language` can be a full tag such as "pt-BR".
 */
export function getExerciseDisplayName(
  exercise: Pick<Exercise, 'name' | 'localizedNames'>,
  language: string | null | undefined
): string {
  const localized = exercise.localizedNames?.[normalizeExerciseLibraryLocale(language)]?.trim();
  return localized || exercise.name;
}
