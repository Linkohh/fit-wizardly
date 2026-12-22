import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import images from '../../imageCredits.json';
import type { ExerciseLibraryRecord } from '../../types';
import { ExerciseCredits } from '../ExerciseCredits';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
const { records }: { records: ExerciseLibraryRecord[] } = JSON.parse(
  readFileSync('public/exercise-data/wger-snapshot.3b62c20f.json', 'utf8')
);

it('tracks all image licenses independently from exercise text', () => {
  const photos = records.flatMap((r) => r.imageUrls ?? []);
  expect(Object.keys(images).sort()).toEqual(photos.sort());
  expect(photos).toHaveLength(402);
  const mixed = records.find((r) => r.sourceId === 12);
  if (!mixed) throw new Error('Missing mixed license fixture');
  const html = renderToStaticMarkup(<ExerciseCredits exercise={mixed} />);
  expect(html).toContain('by-sa/3.0/');
  expect(html).toContain('by-sa/4.0/');
  expect(html).toContain('exerciseimage/');
  expect(html).toContain('exerciseinfo/12/');
  expect(html).toContain('exerciseGuide.adaptation');
});

it('avoids displaying email addresses in contributor credits', () => {
  for (const exercise of records) {
    const html = renderToStaticMarkup(<ExerciseCredits exercise={exercise} />);
    expect(html, exercise.id).not.toContain('@');
    expect(html, exercise.id).not.toContain('exerciseGuide.unknownLicense');
  }
});

function messages(locale: string): Record<string, string> {
  return JSON.parse(readFileSync('src/locales/' + locale + '.json', 'utf8')).exerciseGuide;
}
it.each(['en', 'es', 'de', 'pt'])(
  'keeps translated guidance, credit labels and placeholders aligned in %s',
  (locale) => {
    const english = messages('en');
    const target = messages(locale);
    expect(Object.keys(target).sort()).toEqual(Object.keys(english).sort());
    for (const [key, value] of Object.entries(english)) {
      expect(target[key]?.trim(), key).toBeTruthy();
      expect(target[key]?.match(/{{.*?}}/g)?.sort(), key).toEqual(value.match(/{{.*?}}/g)?.sort());
    }
  }
);

it('separates the Spanish text license from the parent record and image', () => {
  const exercise = records.find((record) => record.id === 'wger:12');
  if (!exercise) throw new Error('Missing mixed license exercise');
  const html = renderToStaticMarkup(<ExerciseCredits exercise={exercise} locale="es-MX" />);
  expect(html).toContain('exerciseGuide.textCredit (ES)');
  expect(html.match(/by-sa\/4.0\//g)).toHaveLength(2);
  expect(html).toContain('by-sa/3.0/');
});
