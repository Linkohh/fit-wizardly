import { describe, expect, it } from 'vitest';
import { muscles } from '@/features/mcl/data/muscles';
import { CONSTRAINT_OPTIONS } from '@/types/fitness';
import { limitationHighlights } from './limitationHighlights';

const ids = (...constraints: Parameters<typeof limitationHighlights>[0] & string[]) =>
  limitationHighlights(constraints, 'Near a limitation').map((highlight) => highlight.muscleId);

describe('limitationHighlights', () => {
  it('marks both shoulders, as injury highlights with the given label', () => {
    const highlights = limitationHighlights(['shoulder_injury'], 'Near a limitation');
    expect(highlights.map((h) => h.muscleId)).toEqual(
      expect.arrayContaining(['anterior-deltoid-left', 'anterior-deltoid-right', 'supraspinatus-left']),
    );
    expect(highlights.every((h) => h.type === 'injury' && h.label === 'Near a limitation')).toBe(true);
  });

  it('only names muscles the map has, for every limitation', () => {
    const known = new Set(muscles.map((muscle) => muscle.id));
    for (const option of CONSTRAINT_OPTIONS.filter((o) => o.id.endsWith('_injury'))) {
      const marked = ids(option.id);
      expect(marked.length, option.id).toBeGreaterThan(0);
      expect(marked.filter((id) => !known.has(id)), option.id).toEqual([]);
    }
  });

  it('marks nothing for movement preferences, and each muscle once for several limitations', () => {
    expect(ids('no_jumping', 'pregnancy', 'balance_issues')).toEqual([]);
    const both = ids('knee_injury', 'back_injury');
    expect(both).toEqual(expect.arrayContaining(['rectus-femoris-left', 'biceps-femoris-right', 'erector-spinae']));
    expect(new Set(both).size).toBe(both.length);
  });
});
