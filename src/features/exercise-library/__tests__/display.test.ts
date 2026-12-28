import { describe, expect, it } from 'vitest';
import { resolveExerciseLibraryDisplayContent, reviewLibraryRecord } from '../display';
import type { ExerciseLibraryRecord } from '../types';
import { stripHtml } from '../utils';

function buildExercise(
  overrides: Partial<ExerciseLibraryRecord> = {}
): ExerciseLibraryRecord {
  return {
    id: 'wger:1',
    source: 'wger',
    sourceId: 1,
    sourceUuid: 'uuid-1',
    slug: 'step-up-1',
    name: 'Step-Up',
    description: 'Step onto the box with control.',
    category: {
      id: 'strength',
      name: 'Strength',
      slug: 'strength',
    },
    primaryMuscles: ['Quads'],
    secondaryMuscles: ['Glutes'],
    equipment: ['Bodyweight'],
    imageUrl: null,
    imageUrls: [],
    licenseInfo: null,
    aliases: ['Chair steps'],
    localizedContent: {
      es: {
        name: 'Subida al banco',
        description: 'Sube al banco con control.',
        aliases: ['Chair steps', 'Step onto bench'],
      },
    },
    searchText: 'step-up chair steps subida al banco',
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
    ...overrides,
  };
}

describe('resolveExerciseLibraryDisplayContent', () => {
  it('returns localized content for a supported locale when available', () => {
    const resolved = resolveExerciseLibraryDisplayContent(
      buildExercise(),
      'es-ES'
    );

    expect(resolved.name).toBe('Subida al banco');
    expect(resolved.description).toBe('Sube al banco con control.');
    expect(resolved.aliases).toEqual(['Chair steps', 'Step onto bench']);
    expect(resolved.resolvedLocale).toBe('es');
  });

  it('falls back to canonical content when the requested locale is unavailable', () => {
    const resolved = resolveExerciseLibraryDisplayContent(
      buildExercise(),
      'de'
    );

    expect(resolved.name).toBe('Step-Up');
    expect(resolved.description).toBe('Step onto the box with control.');
    expect(resolved.aliases).toEqual(['Chair steps']);
    expect(resolved.resolvedLocale).toBe('default');
  });

  it('filters aliases that duplicate the resolved title', () => {
    const resolved = resolveExerciseLibraryDisplayContent(
      buildExercise({
        aliases: ['Step-Up', 'Chair steps'],
        localizedContent: {
          en: {
            name: 'Step-Up',
            description: 'Step onto the box with control.',
            aliases: ['Step-Up', 'Chair steps'],
          },
        },
      }),
      'en'
    );

    expect(resolved.aliases).toEqual(['Chair steps']);
  });

  it('strips machine-translation watermarks from bundled and newly synced descriptions', () => {
    const resolved = resolveExerciseLibraryDisplayContent(
      buildExercise({
        id: 'wger:75',
        localizedContent: {},
        description:
          'Exhale as you lift. Translated with DeepL.com (free version)',
      }),
      'en'
    );

    expect(resolved.description).toBe('Exhale as you lift.');
    expect(
      stripHtml('<p>Lower under control. Translated with DeepL.com (free version).</p>')
    ).toBe('Lower under control.');
  });
});

it.each([
  [1637, 'to do lat pulldowns'],
  [1637, 'hacer jalones al pecho'],
  [1637, 'um Latzüge auszuführen'],
  [674, 'Rowing with resistance bands - Bodyweight Exercise'],
  [614, 'Jump wide, then close'],
  [917, 'Back to cable tower, cable between legs, SZ Bar'],
  [917, 'Volver a torre de cable, cable entre patas, barra SZ'],
  [1096, 'bend it at the hip and knee'],
  [1096, 'flexionarla por la cadera y la rodilla'],
  [1096, 'dobrando-a no quadril e no joelho'],
  [1096, 'in Hüfte und Knie zu beugen'],
  [1603, 'grasp it with a hammer grip'],
  [1603, 'segure-o com pegada martelo'],
  [1717, 'Unilateral triceps exercise with your back to the pulley'],
  [577, 'Stand and grip the barbell with one hand.'],
  [1748, 'Leg Placement: Inner thighs against the padded resistance points'],
  [1748, 'La parte interna de los muslos contra los puntos de resistencia'],
  [1748, 'Die Innenseiten der Oberschenkel liegen an den Polstern'],
] as const)(
  'withholds conflicting cues for %i but accepts a replacement',
  (sourceId, description) => {
    const exercise = buildExercise({
      id: 'wger:' + sourceId,
      sourceId,
      localizedContent: {},
      description,
    });
    expect(
      resolveExerciseLibraryDisplayContent(exercise, 'en').description
    ).toBe('');
    expect(
      resolveExerciseLibraryDisplayContent(
        { ...exercise, description: 'Updated instructions.' },
        'en'
      ).description
    ).toBe('Updated instructions.');
  }
);

it.each([
  ['wger:1924', '3008 Abdominal Crunch', 'Bodyweight', 'Machine'],
  ['wger:1927', 'Inverted Lat Pull Down', 'Pull-up Bar', 'Cable Machine'],
  ['wger:1638', 'Barbell Clean and press', 'Dumbbells', 'Barbell'],
  ['wger:1654', 'Machine Lateral Raise', 'Gym Mat', 'Machine'],
])('corrects only the known equipment mismatch for %s', (id, name, original, expected) => {
  const record = buildExercise({id, name, equipment: [original], searchText: original.toLowerCase()});
  const reviewed = reviewLibraryRecord(record);
  expect(reviewed.equipment).toEqual([expected]);
  expect(reviewed.searchText).toBe(expected.toLowerCase());
  expect(record.equipment).toEqual([original]);
  const changed = {...record, equipment: ['Cable Machine']};
  expect(reviewLibraryRecord(changed)).toBe(changed);
});
