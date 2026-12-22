import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { crossCheckedEnglishGuides } from '../crossCheckedEnglishGuides';
import { galleryPhotos } from '../catalogPhotos';
import { illustratedEnglishGuides } from '../illustratedEnglishGuides';
import { reviewedEnglishGuides } from '../reviewedEnglishGuides';
import { relatedEnglishGuides } from '../relatedEnglishGuides';
import { englishGuides } from '../englishGuides';
import { matchedEnglishGuides } from '../matchedEnglishGuides';
import { mediumEnglishGuides } from '../mediumEnglishGuides';
import { shortEnglishGuides } from '../shortEnglishGuides';
import { shortEnglishGuidesFrom1661 } from '../shortEnglishGuidesFrom1661';
import { hasInstructions, sourceGuide } from '../splitInstructions';

const snapshot: {
  records: { id: string; description: string; imageUrl: string | null; imageUrls: string[] }[];
} = JSON.parse(readFileSync(resolve('public/exercise-data/wger-snapshot.3b62c20f.json'), 'utf8'));
const descriptions = new Map(snapshot.records.map((record) => [record.id, record.description]));

it('keeps every English guide paired with an existing unstructured record', () => {
  for (const [id, steps] of Object.entries(englishGuides)) {
    const original = descriptions.get(id);
    expect(original, id).toBeDefined();
    expect(sourceGuide(original ?? '').steps, id).toHaveLength(0);
    expect(steps, id).toHaveLength(3);
    expect(
      steps?.every((step) => step.trim().length > 0),
      id
    ).toBe(true);
  }
});

it('retains full instructions for the short and medium batches', () => {
  for (const batch of [mediumEnglishGuides, shortEnglishGuides, shortEnglishGuidesFrom1661]) {
    for (const [id, steps] of Object.entries(batch)) {
      expect(englishGuides[id], id).toEqual(steps);
      expect(hasInstructions(descriptions.get(id) ?? ''), id).toBe(true);
    }
  }
});

it('replaces only the reviewed video prompts in the matched batch', () => {
  const prompts = [];
  for (const [id, steps] of Object.entries(matchedEnglishGuides)) {
    expect(englishGuides[id], id).toEqual(steps);
    if (!hasInstructions(descriptions.get(id) ?? '')) prompts.push(id);
  }
  expect(prompts.sort()).toEqual(
    [1861, 1862, 1868, 1870, 1872, 1874, 1875, 1876].map((id) => 'wger:' + id)
  );
});

it('suppresses only standalone video prompts and importer placeholders', () => {
  expect(hasInstructions('View the video to undestand the exercise')).toBe(false);
  expect(hasInstructions('View the video to understand the exercise.')).toBe(false);
  expect(
    hasInstructions(
      'Custom description created by the Integrated Conditioning routine importer for wger.'
    )
  ).toBe(false);
  expect(
    hasInstructions('View the video to understand the exercise. Keep your feet planted.')
  ).toBe(true);
  expect(hasInstructions('See this video: https://example.com/demo')).toBe(true);
});

it('pairs the reviewed guides with image-backed records and filters duplicate illustrations', () => {
  const records = new Map(snapshot.records.map((record) => [record.id, record]));
  for (const [id, steps] of Object.entries(illustratedEnglishGuides)) {
    expect(records.get(id)?.imageUrl, id).toBeTruthy();
    expect(englishGuides[id], id).toEqual(steps);
  }
  const trx = records.get('wger:958');
  expect(galleryPhotos(trx?.imageUrl ?? '', trx?.imageUrls ?? [])).toEqual([trx?.imageUrl]);
});

it('keeps the related guides tied to their own source IDs', () => {
  for (const [id, steps] of Object.entries(relatedEnglishGuides)) {
    expect(englishGuides[id], id).toEqual(steps);
  }
});

it('keeps the cross-checked guides available even when source instructions are withheld', () => {
  for (const [id, steps] of Object.entries(reviewedEnglishGuides)) {
    expect(englishGuides[id], id).toEqual(steps);
  }
  for (const [id, steps] of Object.entries(crossCheckedEnglishGuides)) {
    expect(englishGuides[id], id).toEqual(steps);
  }
});

it('removes unrelated plank slides without suppressing a future image', () => {
  const plank = snapshot.records.find((record) => record.id === 'wger:458');
  const primary = plank?.imageUrl ?? '';
  const replacement = 'https://wger.de/media/exercise-images/458/new.webp';
  expect(galleryPhotos(primary, [...(plank?.imageUrls ?? []), replacement])).toEqual([
    primary,
    replacement,
  ]);
});
