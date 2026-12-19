import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { englishGuides } from '../englishGuides';
import { mediumEnglishGuides } from '../mediumEnglishGuides';
import { hasInstructions, sourceGuide } from '../splitInstructions';

import { shortEnglishGuides } from '../shortEnglishGuides';
import { shortEnglishGuidesFrom1661 } from '../shortEnglishGuidesFrom1661';

it('keeps each short and medium guide paired with an existing unstructured source', () => {
  const snapshot: { records: { id: string; description: string }[] } = JSON.parse(
    readFileSync(resolve('public/exercise-data/wger-snapshot.3b62c20f.json'), 'utf8')
  );
  const descriptions = new Map(snapshot.records.map((record) => [record.id, record.description]));
  for (const [id, steps] of Object.entries({
    ...mediumEnglishGuides,
    ...shortEnglishGuides,
    ...shortEnglishGuidesFrom1661,
  })) {
    const original = descriptions.get(id) ?? '';
    expect(hasInstructions(original), id).toBe(true);
    expect(sourceGuide(original).steps, id).toHaveLength(0);
    expect(englishGuides[id], id).toEqual(steps);
    expect(
      steps.every((step) => step.trim().length > 0),
      id
    ).toBe(true);
  }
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
