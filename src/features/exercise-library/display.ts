import { correctPulleyExercise, correctVariationEquipment, reviewActivityCopy } from './catalogCorrections';
import type {
  ExerciseLibraryDisplayContent,
  ExerciseLibraryLocalizedEntry,
  ExerciseLibraryRecord,
} from './types';
import { normalizeExerciseLibraryLocale } from './locales';
import { stripTranslationWatermark, uniqueStrings } from './utils';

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
  if (id === 'wger:1216' && description.includes('tira con el máximo esfuerzo')) return '';
  if (id === 'wger:1246' && description.includes('una abertura de los brazos')) return '';
  if (id === 'wger:1263' && description.includes('la respiración será perfecta')) return '';
  if (id === 'wger:1455' && description.includes('por debajo del abdomen')) return '';
  if (id === 'wger:1496' && description.includes('inclina el cuerpo hacia el brazo')) return '';
  if (id === 'wger:1717' && description.startsWith('Ejerecicio realizado en polea alta')) return '';
  if (id === 'wger:1216' && description.includes('pull with max effort')) return '';
  if (id === 'wger:1496' && description.includes('lean body into the arm')) return '';
  if (id === 'wger:1755' && description.includes('pull elbows to ceiling')) return '';
  if (['wger:1919', 'wger:1920', 'wger:1921'].includes(id) && description.startsWith('Deep loaded stretch')) return '';
  if (id === 'wger:1246' && description.includes('open your arms in line with your shoulders')) return '';
  if (id === 'wger:1263' && description.includes("It's not good to lift your back off the floor")) return '';
  if (id === 'wger:1455' && description.includes('back under your stomach')) return '';
  if (id === 'wger:1778' && description.startsWith('Inclinado 90 graus')) return '';
  if (id === 'wger:2486' && description.startsWith('Same motion as the Bobbing Exhale Drill')) return '';
  if (id === 'wger:1637' && /to do lat pulldowns|hacer jalones al pecho|um Latzüge auszuführen/i.test(description)) return '';
  if (id === 'wger:674' && description === 'Rowing with resistance bands - Bodyweight Exercise') return '';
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
  return stripTranslationWatermark(description);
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
export function reviewLibraryRecord(record: ExerciseLibraryRecord): ExerciseLibraryRecord {
  if (
    record.id === 'wger:1603' &&
    record.name === 'Leg curl with elastic' &&
    record.category.slug === 'calves' &&
    record.primaryMuscles.join() === 'Calves' &&
    record.secondaryMuscles.join() === 'Hamstrings'
  ) {
    return {
      ...record,
      category: { id: '9', name: 'Legs', slug: 'legs' },
      primaryMuscles: ['Hamstrings'],
      secondaryMuscles: ['Calves'],
      searchText: record.searchText.replace('calves calves hamstrings', 'legs hamstrings calves'),
    };
  }
  if (
    record.id === 'wger:917' &&
    record.name === 'Straight Bar Cable Front Raise' &&
    record.equipment.join() === 'Cable Machine,SZ-Bar'
  ) {
    return {
      ...record,
      equipment: ['Cable Machine', 'Straight Bar'],
      searchText: record.searchText.replace(/sz[- ]bar/g, 'straight bar'),
    };
  }
  if (record.id === 'wger:1717') return correctPulleyExercise(record);
  const corrected = correctVariationEquipment(reviewActivityCopy(record));
  if (corrected !== record || record.equipment.length !== 1) return corrected;
  const [item] = record.equipment;
  if (record.id === 'wger:1924' && record.name === '3008 Abdominal Crunch' && item === 'Bodyweight') {
    return { ...record, equipment: ['Machine'], searchText: record.searchText.replace(/\bbodyweight\b/i, 'machine') };
  }
  if (record.id === 'wger:1927' && record.name === 'Inverted Lat Pull Down' && item === 'Pull-up Bar') {
    return { ...record, equipment: ['Cable Machine'], searchText: record.searchText.replace(/pull-up bar/i, 'cable machine') };
  }
  if (record.id === 'wger:1638' && record.name === 'Barbell Clean and press' && item === 'Dumbbells') {
    return { ...record, equipment: ['Barbell'], searchText: record.searchText.replace(/\bdumbbells\b/i, 'barbell') };
  }
  if (record.id === 'wger:1654' && record.name === 'Machine Lateral Raise' && item === 'Gym Mat') {
    return { ...record, equipment: ['Machine'], searchText: record.searchText.replace(/\bgym mat\b/i, 'machine') };
  }
  return record;
}
