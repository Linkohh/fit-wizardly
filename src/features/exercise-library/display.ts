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
  if (id === 'wger:614' && description === 'Jump wide, then close') return '';
  if (id === 'wger:917' && /cable between legs, SZ Bar|cable entre patas, barra SZ/i.test(description)) return '';
  if (id === 'wger:1096' && /bend it at the hip and knee|flexionarla por la cadera y la rodilla|dobrando-a no quadril e no joelho|in Hüfte und Knie zu beugen/i.test(description)) return '';
  if (id === 'wger:1603' && /grasp it with a hammer grip|segure-o com pegada martelo/i.test(description)) return '';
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

// Scope corrections to the library. Keep the synced record and plan inputs intact.
export function reviewLibraryEquipment(record: ExerciseLibraryRecord): ExerciseLibraryRecord {
  if (record.equipment.length !== 1) return record;
  const [item] = record.equipment;
  if (record.id === 'wger:1638' && record.name === 'Barbell Clean and press' && item === 'Dumbbells') {
    return { ...record, equipment: ['Barbell'], searchText: record.searchText.replace(/\bdumbbells\b/i, 'barbell') };
  }
  if (record.id === 'wger:1654' && record.name === 'Machine Lateral Raise' && item === 'Gym Mat') {
    return { ...record, equipment: ['Machine'], searchText: record.searchText.replace(/\bgym mat\b/i, 'machine') };
  }
  return record;
}
