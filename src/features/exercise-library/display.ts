import type {
  ExerciseLibraryDisplayContent,
  ExerciseLibraryLocalizedEntry,
  ExerciseLibraryRecord,
} from './types';
import { normalizeExerciseLibraryLocale } from './locales';
import { uniqueStrings } from './utils';

function hasLocalizedValue(
  content: ExerciseLibraryLocalizedEntry | undefined
): content is ExerciseLibraryLocalizedEntry {
  if (!content) return false;

  return (
    typeof content.name === 'string' ||
    typeof content.description === 'string' ||
    Array.isArray(content.aliases)
  );
}

function getFilteredAliases(name: string, aliases: string[]) {
  const normalizedName = name.trim().toLowerCase();

  return uniqueStrings(
    aliases
      .map((alias) => alias.trim())
      .filter((alias) => alias !== '' && alias.toLowerCase() !== normalizedName)
  );
}

// Hide only known conflicting source cues. Corrected feeds can surface again without an ID change.
function reviewedDescription(id: string, description: string) {
  if (
    id === 'wger:1717' &&
    description.startsWith('Unilateral triceps exercise')
  )
    return '';
  if (
    id === 'wger:577' &&
    description.includes('grip the barbell with one hand')
  )
    return '';
  if (
    id === 'wger:1748' &&
    /inner thighs against|parte interna de los muslos contra|Innenseiten der Oberschenkel liegen an/i.test(
      description
    )
  )
    return '';
  return description;
}

export function resolveExerciseLibraryDisplayContent(
  record: ExerciseLibraryRecord,
  locale: string | null | undefined
): ExerciseLibraryDisplayContent {
  const normalizedLocale = normalizeExerciseLibraryLocale(locale);
  const localizedEntry = record.localizedContent?.[normalizedLocale];
  const hasLocalizedEntry = hasLocalizedValue(localizedEntry);
  const resolvedName =
    localizedEntry?.name?.trim() || record.name || 'Exercise';
  const resolvedDescription =
    localizedEntry?.description?.trim() || record.description || '';
  const resolvedAliases = getFilteredAliases(
    resolvedName,
    hasLocalizedEntry
      ? uniqueStrings([
          ...(localizedEntry?.aliases ?? []),
          ...(record.aliases ?? []),
        ])
      : (record.aliases ?? [])
  );

  return {
    name: resolvedName,
    description: reviewedDescription(record.id, resolvedDescription),
    aliases: resolvedAliases,
    resolvedLocale: hasLocalizedEntry ? normalizedLocale : 'default',
  };
}
