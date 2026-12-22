import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { demoMovement } from '@/lib/exerciseDemo';
import { catalogVideoFor } from '../../catalogVideos';
import { galleryPhotos, isExcludedPhoto } from '../../catalogPhotos';
import { resolveExerciseLibraryDisplayContent, reviewLibraryRecord } from '../../display';
import type { ExerciseLibraryRecord } from '../../types';
import { variationGuides } from '../../variationGuides';
import { ExerciseDemonstration } from '../ExerciseDemonstration';
import { ExerciseInstructions, ExerciseWalkthrough } from '../ExerciseInstructions';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const { records }: { records: ExerciseLibraryRecord[] } = JSON.parse(
  readFileSync('public/exercise-data/wger-snapshot.3b62c20f.json', 'utf8')
);

function instructions(record: ExerciseLibraryRecord, locale = 'en') {
  const exercise = reviewLibraryRecord(record);
  const { description } = resolveExerciseLibraryDisplayContent(exercise, locale);
  return <ExerciseInstructions exercise={exercise} locale={locale} description={description} />;
}

function readChecklistIds(completed: boolean) {
  const tracker = readFileSync('docs/project/EXERCISE_GUIDANCE.md', 'utf8');
  const queue = tracker
    .split('### Current review queue')[1]
    ?.split('#### Remaining release checks')[0];
  if (!queue) throw new Error('Missing exercise review queue');
  const groups = Array.from(
    queue.matchAll(/^- \[([x ])\] .*?\((\d+)\)\*\* · ([0-9, ]+)\./gm)
  ).filter(([, status]) => (status === 'x') === completed);
  return Array.from(groups)
    .flatMap(([, , count, list]) => {
      const ids = list.split(', ').map(Number);
      expect(ids).toHaveLength(Number(count));
      return ids;
    })
    .sort((a, b) => a - b);
}

it('reconciles the live checklist against the rendered English catalog', () => {
  const counts = { numbered: 0, unavailable: 0, mapped: 0, galleries: 0, extras: 0 };
  const pending: number[] = [];
  const prose: number[] = [];
  for (const record of records) {
    const html = renderToStaticMarkup(instructions(record));
    if (html.includes('<ol ')) counts.numbered++;
    else if (html.includes('exerciseGuide.missing')) counts.unavailable++;
    else if (record.sourceId) prose.push(record.sourceId);
    if (record.sourceId && html.includes('exerciseGuide.missing')) pending.push(record.sourceId);
    if (demoMovement(record.id)) counts.mapped++;
    if (!record.imageUrl || isExcludedPhoto(record.imageUrl)) continue;
    const extra = galleryPhotos(record.imageUrl, record.imageUrls ?? []).length - 1;
    if (extra > 0) counts.galleries++;
    counts.extras += extra;
  }
  expect(pending.sort((a, b) => a - b)).toEqual(readChecklistIds(false));
  expect(prose.sort((a, b) => a - b)).toEqual([
    319, 527, 529, 530, 624, 908, 961, 1104, 1114, 1204, 1285, 1462, 1537, 1574, 1584, 1854, 1855,
    1856, 1857, 1858, 1859, 2480, 2487, 2538, 2549,
  ]);
  expect(records).toHaveLength(986);
  expect(counts).toEqual({
    numbered: 961,
    unavailable: 0,
    mapped: 144,
    galleries: 67,
    extras: 83,
  });
});

it('matches each completed checklist ID with three visible English steps', () => {
  const completed = readChecklistIds(true);
  expect(completed).toHaveLength(46);
  expect(completed).toEqual(
    Object.keys(variationGuides)
      .map((id) => Number(id.slice(5)))
      .sort((a, b) => a - b)
  );
  for (const id of completed) {
    const record = records.find((item) => item.sourceId === id);
    if (!record) throw new Error('Missing catalog record ' + id);
    const guide = variationGuides[record.id];
    expect(reviewLibraryRecord(record).name, record.id).toBe(guide?.name);
    const html = renderToStaticMarkup(instructions(record));
    expect(html.match(/<li /g), record.id).toHaveLength(3);
    expect(
      guide?.steps.every((step) => step.trim().length > 0),
      record.id
    ).toBe(true);
  }
});

it('preserves the source and switches away from English steps on a language change', () => {
  const scissors = records.find((record) => record.id === 'wger:545');
  if (!scissors) throw new Error('Missing Scissors in the catalog');
  const { rerender } = render(instructions(scissors));
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  const source = screen.getByText('exerciseGuide.source');
  expect(source.parentElement).not.toHaveAttribute('open');
  fireEvent.click(source);
  expect(source.parentElement).toHaveAttribute('open');
  expect(source.parentElement).toHaveTextContent('transverse abdominals');
  rerender(instructions(scissors, 'de'));
  expect(screen.queryByText(/For vertical scissors/)).toBeNull();
});

it('shows the band curl as a leg exercise without rewriting synced muscle data', () => {
  const curl = records.find((record) => record.id === 'wger:1603');
  if (!curl) throw new Error('Missing band curl in the catalog');
  const reviewed = reviewLibraryRecord(curl);
  expect(reviewed.category.slug).toBe('legs');
  expect(reviewed.primaryMuscles).toEqual(['Hamstrings']);
  expect(reviewed.secondaryMuscles).toEqual(['Calves']);
  expect(curl.primaryMuscles).toEqual(['Calves']);
  expect(reviewLibraryRecord(reviewed)).toBe(reviewed);
});

it('keeps pulley guidance off a neck exercise and leaves the source record intact', () => {
  const original = records.find((record) => record.sourceId === 1717);
  if (!original) throw new Error('Missing pulley record');
  const corrected = reviewLibraryRecord(original);
  expect(resolveExerciseLibraryDisplayContent(corrected, 'en').name).toBe(
    'Single-arm overhead cable triceps extension'
  );
  expect(corrected.primaryMuscles).toEqual(['Triceps']);
  expect(corrected.equipment).toEqual(['Cable Machine']);
  expect(corrected.searchText).not.toContain('neck');
  expect(original.name).toBe('Neck extension');
  const updated = { ...original, description: 'A corrected neck exercise.' };
  expect(reviewLibraryRecord(updated)).toBe(updated);
  expect(renderToStaticMarkup(instructions(updated))).not.toContain('Fit a single handle');
});

it.each([
  [258, 'Cable Machine'],
  [259, 'Cable Machine'],
  [556, 'Machine'],
  [1575, 'Dowel'],
  [1093, 'Rowing Machine'],
  [1527, 'Machine'],
  [2636, 'FlexBar'],
  [2637, 'FlexBar'],
  [2638, 'FlexBar'],
  [2756, 'Gymnastic Rings'],
  [1593, 'Smith Machine'],
  [1694, 'Machine'],
] as const)(
  'uses reviewed equipment in the library for %i only while the source matches',
  (sourceId, equipment) => {
    const original = records.find((record) => record.sourceId === sourceId);
    if (!original) throw new Error('Missing exercise ' + sourceId);
    const reviewed = reviewLibraryRecord(original);
    expect(reviewed.equipment).toEqual([equipment]);
    expect(reviewed.searchText).toContain(equipment.toLowerCase());
    const changed = { ...original, name: 'Different movement' };
    expect(reviewLibraryRecord(changed)).toBe(changed);
    if (variationGuides[original.id])
      expect(renderToStaticMarkup(instructions(changed))).not.toContain('<ol ');
  }
);

it('withholds conflicting source cues and the mismatched row photo', () => {
  for (const id of [1216, 1246, 1263, 1455, 1496, 1637, 1755, 1778, 1919, 1920, 1921, 2486]) {
    const record = records.find((entry) => entry.sourceId === id);
    if (!record) throw new Error('Missing record ' + id);
    expect(renderToStaticMarkup(instructions(record)), record.id).not.toContain(
      'exerciseGuide.source'
    );
    if (id === 1637) expect(isExcludedPhoto(record.imageUrl ?? '')).toBe(true);
  }
});

it('shows the timed swim in English while retaining the German source and search term', () => {
  const original = records.find((record) => record.sourceId === 1574);
  if (!original) throw new Error('Missing timed swim');
  const reviewed = reviewLibraryRecord(original);
  expect(resolveExerciseLibraryDisplayContent(reviewed, 'en-US')).toMatchObject({
    name: 'Swimming',
    description: 'Swim 800 meters in 20 minutes.',
  });
  expect(resolveExerciseLibraryDisplayContent(reviewed, 'de').description).toBe(
    original.description
  );
  expect(reviewed.searchText).toContain('swimming');
  expect(reviewed.searchText).toContain('schwimmen');
  expect(reviewLibraryRecord(reviewed)).toBe(reviewed);
  expect(original.name).toBe('Schwimmen');
});

it.each([
  [527, 'park or on a track'],
  [529, 'hill repeats'],
  [908, 'speak'],
  [1104, '100 steps per minute'],
  [1114, 'rest period'],
  [1462, 'straight punches'],
] as const)('keeps the short English activity readable for %i', (id, phrase) => {
  const original = records.find((record) => record.sourceId === id);
  if (!original) throw new Error('Missing activity ' + id);
  const reviewed = reviewLibraryRecord(original);
  expect(resolveExerciseLibraryDisplayContent(reviewed, 'en').description).toContain(phrase);
  expect(reviewLibraryRecord(reviewed)).toBe(reviewed);
});

it('uses a straight bar for the named cable front raise without changing the catalog', () => {
  const original = records.find((record) => record.sourceId === 917);
  if (!original) throw new Error('Missing front raise');
  const reviewed = reviewLibraryRecord(original);
  expect(reviewed.equipment).toEqual(['Cable Machine', 'Straight Bar']);
  expect(reviewed.searchText).not.toMatch(/sz[- ]bar/i);
  expect(original.equipment).toContain('SZ-Bar');
  expect(renderToStaticMarkup(instructions(original))).toContain('straight bar overhand');
});

it('fills only reviewed blank tags for explicitly named equipment', () => {
  const missing = records.filter(
    (record) =>
      !record.equipment.length &&
      /barbell|dumbbell|kettlebell|cable|machine|resistance band/i.test(record.name)
  );
  expect(missing).toHaveLength(35);
  for (const original of missing) {
    const reviewed = reviewLibraryRecord(original);
    expect(reviewed.equipment).toHaveLength(1);
    expect(reviewed.searchText).toContain(reviewed.equipment[0].toLowerCase());
    const changed = { ...original, equipment: ['Other'] };
    expect(reviewLibraryRecord(changed)).toBe(changed);
    expect(reviewLibraryRecord(reviewed)).toBe(reviewed);
  }
});

it('covers all 46 reviewed variations and the two conflicting equipment guides in Spanish', () => {
  for (const id of [...readChecklistIds(true), 917, 1603]) {
    const exercise = records.find((r) => r.sourceId === id);
    if (!exercise) throw new Error('Missing catalog record ' + id);
    const html = renderToStaticMarkup(instructions(exercise, 'es-MX'));
    expect(html.match(/<li /g), exercise.name).toHaveLength(3);
    expect(html).not.toContain('exerciseGuide.englishFallback');
    expect(html).not.toMatch(
      /máximo esfuerzo|abertura de los brazos|por debajo del abdomen|inclina el cuerpo hacia el brazo|la respiración será perfecta/
    );
  }
});
it('provides instructions when the Spanish source is incomplete', () => {
  const missing: number[] = [];
  let fallbacks = 0;
  for (const exercise of records) {
    const html = renderToStaticMarkup(instructions(exercise, 'es'));
    if (html.includes('exerciseGuide.missing')) missing.push(Number(exercise.sourceId));
    if (html.includes('exerciseGuide.englishFallback')) {
      fallbacks++;
    }
  }
  expect(missing).toEqual([]);
  expect(fallbacks).toBe(0);
});

it('shows Spanish steps with the original English behind a labelled disclosure', () => {
  const exercise = records.find((r) => r.sourceId === 1186);
  if (!exercise) throw new Error('Missing cable row');
  const { rerender } = render(instructions(exercise, 'es'));
  expect(screen.getByText(/Frente a la polea baja/)).toBeVisible();
  const disclosure = screen.getByText(/English$/);
  expect(disclosure.parentElement).not.toHaveAttribute('open');
  fireEvent.click(disclosure);
  expect(disclosure.parentElement?.querySelector('[lang="en"]')).toBeVisible();
  rerender(instructions(exercise, 'en'));
  expect(screen.queryByText(/Frente a la polea baja/)).toBeNull();
});

it('offers the same demo control on every catalog entry before requesting any media', () => {
  for (const record of records) {
    const html = renderToStaticMarkup(
      <ExerciseDemonstration infoTarget={null} id={record.id} name={record.name}>
        Diagram
      </ExerciseDemonstration>
    );
    expect(html, record.id).toContain('exerciseGuide.loadDemo');
    expect(html, record.id).not.toContain('<video');
  }
});

it('attaches distinct provider routes or a readable walkthrough for every remaining entry', () => {
  const urls = new Set<string>();
  let attachments = 0;
  for (const record of records) {
    const clip = catalogVideoFor(record.id);
    if (clip) {
      expect(demoMovement(record.id)).toBeUndefined();
      expect(clip.name).toBe(record.name.replace(/ \(Custom\)$/, ''));
      expect(clip.url).toMatch(
        /^https:\/\/wger\.de\/media\/exercise-video\/\d+\/[a-f0-9-]{36}\.mp4$/i
      );
      expect(clip.author).toBeTruthy();
      urls.add(clip.url);
      attachments++;
    } else if (!demoMovement(record.id)) {
      const exercise = reviewLibraryRecord(record);
      for (const locale of ['en', 'es']) {
        const { description } = resolveExerciseLibraryDisplayContent(exercise, locale);
        const html = renderToStaticMarkup(
          <ExerciseWalkthrough exercise={exercise} locale={locale} description={description} />
        );
        expect(html, record.id + locale).toContain('exerciseGuide.walkthrough');
      }
    }
  }
  expect(attachments).toBe(75);
  expect(urls.size).toBe(68);
});
