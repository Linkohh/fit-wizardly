import { describe, expect, it } from 'vitest';
import de from '@/locales/de.json';
import en from '@/locales/en.json';
import es from '@/locales/es.json';
import pt from '@/locales/pt.json';
import manifest from '../data/pinnedMotionManifest.json';
import { localizeMistake, localizeMuscle } from '../localize3D';

const muscles = [...new Set(manifest.flatMap((motion) => motion.muscles.map((m) => m.name)))];
const mistakes = [...new Set(manifest.flatMap((motion) => motion.mistakes.map((m) => m.label)))];

function translator(locale: Record<string, unknown>) {
  return (key: string, options: { defaultValue: string }) => {
    const value = key.split('.').reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      locale
    );
    return typeof value === 'string' ? value : options.defaultValue;
  };
}

describe('localize3D', () => {
  it.each([
    ['en', en],
    ['es', es],
    ['de', de],
    ['pt', pt],
  ])('has every bundled muscle and mistake name in %s', (_language, locale) => {
    const missing = () => '__missing__';
    const t = translator(locale);
    const strict = (key: string) => t(key, { defaultValue: missing() });
    expect(muscles.filter((name) => localizeMuscle(strict, name) === '__missing__')).toEqual([]);
    expect(mistakes.filter((label) => localizeMistake(strict, label) === '__missing__')).toEqual([]);
  });

  it('keeps the English wording identical to the clip data', () => {
    const t = translator(en);
    expect(muscles.map((name) => localizeMuscle(t, name))).toEqual(muscles);
    expect(mistakes.map((label) => localizeMistake(t, label))).toEqual(mistakes);
  });

  it('falls back to the clip text for a name it does not know', () => {
    expect(localizeMistake(translator(de), 'Brand new cue')).toBe('Brand new cue');
  });
});
