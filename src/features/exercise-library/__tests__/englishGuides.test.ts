import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { englishGuides } from '../englishGuides';
import { mediumEnglishGuides } from '../mediumEnglishGuides';
import { hasInstructions, sourceGuide } from '../splitInstructions';

it('keeps each medium guide paired with an existing unstructured source', () => {
  const snapshot: { records: { id: string; description: string }[] } = JSON.parse(
    readFileSync(resolve('public/exercise-data/wger-snapshot.3b62c20f.json'), 'utf8')
  );
  const descriptions = new Map(snapshot.records.map((record) => [record.id, record.description]));
  for (const [id, steps] of Object.entries(mediumEnglishGuides)) {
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
