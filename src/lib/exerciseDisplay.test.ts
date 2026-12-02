import { describe, expect, it } from 'vitest';
import { getExerciseDisplayName } from './exerciseDisplay';

const exercise = {
  name: 'Squat',
  localizedNames: { es: 'Sentadilla', de: 'Kniebeuge', pt: '  ' },
};

describe('getExerciseDisplayName', () => {
  it('uses the user language when a translation exists', () => {
    expect(getExerciseDisplayName(exercise, 'es')).toBe('Sentadilla');
    expect(getExerciseDisplayName(exercise, 'de')).toBe('Kniebeuge');
  });

  it('understands full language tags', () => {
    expect(getExerciseDisplayName(exercise, 'es-MX')).toBe('Sentadilla');
    expect(getExerciseDisplayName(exercise, 'DE-at')).toBe('Kniebeuge');
  });

  it('falls back to the English name when there is no usable translation', () => {
    expect(getExerciseDisplayName(exercise, 'pt')).toBe('Squat'); // blank translation
    expect(getExerciseDisplayName(exercise, 'en')).toBe('Squat');
    expect(getExerciseDisplayName(exercise, 'fr')).toBe('Squat'); // unsupported language
    expect(getExerciseDisplayName(exercise, undefined)).toBe('Squat');
    expect(getExerciseDisplayName({ name: 'Plank' }, 'es')).toBe('Plank');
  });
});
