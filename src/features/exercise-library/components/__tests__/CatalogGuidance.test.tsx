import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { demoMovement } from '@/lib/exerciseDemo';
import { galleryPhotos, isExcludedPhoto } from '../../catalogPhotos';
import { resolveExerciseLibraryDisplayContent, reviewLibraryRecord } from '../../display';
import type { ExerciseLibraryRecord } from '../../types';
import { ExerciseInstructions } from '../ExerciseInstructions';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const { records }: { records: ExerciseLibraryRecord[] } = JSON.parse(
  readFileSync('public/exercise-data/wger-snapshot.3b62c20f.json', 'utf8')
);

function instructions(exercise: ExerciseLibraryRecord, locale = 'en') {
  const { description } = resolveExerciseLibraryDisplayContent(exercise, locale);
  return <ExerciseInstructions exercise={exercise} locale={locale} description={description} />;
}

function readChecklistIds() {
  const tracker = readFileSync('docs/project/EXERCISE_GUIDANCE.md', 'utf8');
  const queue = tracker
    .split('### Current review queue')[1]
    ?.split('#### Remaining release checks')[0];
  if (!queue) throw new Error('Missing exercise review queue');
  const groups = queue.matchAll(/^- \[ \] .*?\((\d+)\)\*\* · ([0-9, ]+)\./gm);
  return Array.from(groups)
    .flatMap(([, count, list]) => {
      const ids = list.split(', ').map(Number);
      expect(ids).toHaveLength(Number(count));
      return ids;
    })
    .sort((a, b) => a - b);
}

it('reconciles the live checklist against the rendered English catalog', () => {
  const counts = { numbered: 0, overview: 0, unavailable: 0, mapped: 0, galleries: 0, extras: 0 };
  const pending: number[] = [];
  for (const record of records) {
    const html = renderToStaticMarkup(instructions(record));
    if (html.includes('<ol ')) counts.numbered++;
    if (html.includes('exerciseGuide.overview')) counts.overview++;
    if (html.includes('exerciseGuide.missing')) counts.unavailable++;
    if (record.sourceId && /exerciseGuide\.(overview|missing)/.test(html))
      pending.push(record.sourceId);
    if (demoMovement(record.id)) counts.mapped++;
    if (!record.imageUrl || isExcludedPhoto(record.imageUrl)) continue;
    const extra = galleryPhotos(record.imageUrl, record.imageUrls ?? []).length - 1;
    if (extra > 0) counts.galleries++;
    counts.extras += extra;
  }
  expect(pending.sort((a, b) => a - b)).toEqual(readChecklistIds());
  expect(records).toHaveLength(986);
  expect(counts).toEqual({
    numbered: 915,
    overview: 39,
    unavailable: 7,
    mapped: 120,
    galleries: 67,
    extras: 83,
  });
});

it('keeps an overview separate from the original and respects language changes', () => {
  const scissors = records.find((record) => record.id === 'wger:545');
  if (!scissors) throw new Error('Missing Scissors in the catalog');
  const { rerender } = render(instructions(scissors));
  expect(screen.getByText('exerciseGuide.overview')).toBeVisible();
  const source = screen.getByText('exerciseGuide.source');
  expect(source.parentElement).not.toHaveAttribute('open');
  fireEvent.click(source);
  expect(source.parentElement).toHaveAttribute('open');
  expect(source.parentElement).toHaveTextContent('transverse abdominals');
  rerender(instructions(scissors, 'de'));
  expect(screen.queryByText('exerciseGuide.overview')).toBeNull();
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
