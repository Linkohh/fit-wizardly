import { describe, expect, it } from 'vitest';
import {
  createRecordSearchIndex,
  editDistance,
  getRecordSearchIndex,
  normalizeSearchText,
  searchRecords,
} from '../recordSearch';
import type { ExerciseLibraryRecord } from '../types';

function record(
  id: number,
  name: string,
  overrides: Partial<ExerciseLibraryRecord> = {}
): ExerciseLibraryRecord {
  return {
    id: `wger:${id}`,
    source: 'wger',
    sourceId: id,
    sourceUuid: `uuid-${id}`,
    slug: `exercise-${id}`,
    name,
    description: '',
    category: { id: 'strength', name: 'Strength', slug: 'strength' },
    primaryMuscles: [],
    secondaryMuscles: [],
    equipment: [],
    imageUrl: null,
    imageUrls: [],
    licenseInfo: null,
    aliases: [],
    localizedContent: {},
    searchText: name.toLowerCase(),
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
    ...overrides,
  };
}

const catalog = [
  record(1, 'Incline Bench Press', { primaryMuscles: ['Chest'], equipment: ['Barbell'] }),
  record(2, 'Bench', { primaryMuscles: ['Chest'] }),
  record(3, 'Bench Press', { primaryMuscles: ['Chest'], equipment: ['Barbell'] }),
  record(4, 'Benchmark Squat', { primaryMuscles: ['Quads'] }),
  record(5, 'Barbell Row', { primaryMuscles: ['Back'], equipment: ['Barbell'] }),
  record(6, 'Kniebeuge', {
    aliases: ['Squat'],
    localizedContent: { de: { name: 'Kniebeuge', description: '', aliases: ['Hocke'] } },
    primaryMuscles: ['Quads'],
  }),
  record(7, 'Sentadilla', {
    localizedContent: { es: { name: 'Sentadilla con barra', description: '', aliases: [] } },
  }),
  record(8, 'Overhead Press', { primaryMuscles: ['Shoulders'], equipment: ['Barbell'] }),
  record(9, 'Pull-Up', { primaryMuscles: ['Back'], equipment: ['Pull-up bar'] }),
  record(10, 'Dumbbell Curl', { primaryMuscles: ['Biceps'], equipment: ['Dumbbell'] }),
];

const index = createRecordSearchIndex(catalog);
const names = (query: string, options?: Parameters<typeof searchRecords>[2]) =>
  searchRecords(index, query, options).map((item) => item.name);

describe('normalizeSearchText', () => {
  it('lowercases, folds accents, and collapses punctuation and spaces', () => {
    expect(normalizeSearchText('  Pull-Up!  ')).toBe('pull up');
    expect(normalizeSearchText('Sentadilla Búlgara')).toBe('sentadilla bulgara');
    expect(normalizeSearchText('Kniebeuge (Fußball)')).toBe('kniebeuge fußball');
    expect(normalizeSearchText('???')).toBe('');
  });
});

describe('searchRecords ranking', () => {
  it('ranks exact name, then name prefix, then a word start, then other matches', () => {
    expect(names('bench')).toEqual([
      'Bench', // exact
      'Bench Press', // starts with, shorter name first
      'Benchmark Squat', // starts with (not a word, but still a prefix of the name)
      'Incline Bench Press', // starts a later word
    ]);
  });

  it('puts an exact multi-word name above longer names containing it', () => {
    expect(names('bench press')[0]).toBe('Bench Press');
    expect(names('bench press')).toContain('Incline Bench Press');
  });

  it('matches aliases and localized names in every locale', () => {
    expect(names('squat')).toContain('Kniebeuge'); // alias
    expect(names('hocke')).toEqual(['Kniebeuge']); // localized alias
    expect(names('sentadilla con barra')).toEqual(['Sentadilla']); // localized name
  });

  it('ignores accents in the query and in the data', () => {
    expect(names('sentadílla')).toEqual(['Sentadilla']);
  });

  it('matches muscles and equipment through the record fields', () => {
    expect(names('biceps')).toEqual(['Dumbbell Curl']);
    expect(names('pull up bar')).toEqual(['Pull-Up']);
  });

  it('requires every word to match', () => {
    expect(names('barbell row')).toEqual(['Barbell Row']);
    expect(names('barbell zzz')).toEqual([]);
  });

  it('returns nothing for an empty or symbol-only query', () => {
    expect(names('')).toEqual([]);
    expect(names('   ')).toEqual([]);
    expect(names('?!')).toEqual([]);
  });

  it('honors the limit', () => {
    expect(names('press', { limit: 2 })).toHaveLength(2);
  });

  it('lets a small boost reorder results inside a tier but not across tiers', () => {
    const favorites = new Set(['wger:1']);
    const boost = (item: ExerciseLibraryRecord) => (favorites.has(item.id) ? 9 : 0);

    // "Incline Bench Press" (60) stays below the exact "Bench" (100) even when boosted.
    expect(names('bench', { boost })[0]).toBe('Bench');
    // Among equal "press" matches the boosted favorite moves ahead.
    const pressed = names('press', { boost });
    expect(pressed.indexOf('Incline Bench Press')).toBeLessThan(pressed.indexOf('Overhead Press'));
  });
});

describe('searchRecords typo tolerance', () => {
  it('finds a transposed or misspelled word when strict matching finds little', () => {
    expect(names('benhc press')).toContain('Bench Press');
    expect(names('barbel row')).toContain('Barbell Row');
    expect(names('dumbell curl')).toContain('Dumbbell Curl');
  });

  it('keeps typo matches below every strict match', () => {
    const withNeighbor = createRecordSearchIndex([...catalog, record(50, 'Bunch Hold')]);
    const results = searchRecords(withNeighbor, 'bench').map((item) => item.name);

    expect(results[0]).toBe('Bench');
    expect(results).toContain('Bunch Hold'); // one letter off, found because strict matches are few
    expect(results.indexOf('Bunch Hold')).toBe(results.length - 1);
  });

  it('finds a word with a missing letter', () => {
    expect(names('bnch')).toContain('Bench');
  });

  it('does not guess on short words', () => {
    expect(names('rw')).toEqual([]);
    expect(names('cur')).toEqual(['Dumbbell Curl']); // a strict prefix, not a typo
  });

  it('does not stretch too far', () => {
    expect(names('qqqqqqq')).toEqual([]);
    expect(names('bxxch')).toEqual([]);
  });

  it('skips the typo pass when there are enough strict matches', () => {
    const many = createRecordSearchIndex(
      Array.from({ length: 8 }, (_, i) => record(100 + i, `Press Variation ${i}`)).concat(record(200, 'Prees Special'))
    );

    expect(searchRecords(many, 'press', { limit: 50 }).map((item) => item.name)).not.toContain('Prees Special');
  });
});

describe('editDistance', () => {
  it('counts a transposition as one edit and gives up early', () => {
    expect(editDistance('bench', 'benhc', 2)).toBe(1);
    expect(editDistance('bench', 'bench', 2)).toBe(0);
    expect(editDistance('abcdefgh', 'zzzzzzzz', 2)).toBe(3);
    expect(editDistance('a', 'abcdef', 2)).toBe(3);
  });
});

describe('record search index', () => {
  it('is memoized per records array and rebuilt for a new one', () => {
    const first = getRecordSearchIndex(catalog);

    expect(getRecordSearchIndex(catalog)).toBe(first);
    expect(getRecordSearchIndex([...catalog])).not.toBe(first);
  });

  it('survives records with missing optional data', () => {
    const sparse = { ...record(300, 'Odd Record'), localizedContent: undefined, aliases: undefined } as unknown as ExerciseLibraryRecord;

    expect(() => createRecordSearchIndex([sparse])).not.toThrow();
    expect(searchRecords(createRecordSearchIndex([sparse]), 'odd')).toHaveLength(1);
  });

  it('stays fast on a catalog the size of the real one (logged, not asserted)', () => {
    const big = createRecordSearchIndex(
      Array.from({ length: 885 }, (_, i) => record(1000 + i, `Bench Press Variation ${i}`, { primaryMuscles: ['Chest'] }))
    );
    const queries = ['b', 'be', 'ben', 'bench', 'bench p', 'bench pr', 'bench pre', 'bnch press', 'variation 12'];
    const start = performance.now();
    for (const query of queries) searchRecords(big, query);
    const perQuery = (performance.now() - start) / queries.length;

    console.info(`recordSearch: ${perQuery.toFixed(2)} ms per query over 885 records`);
    // A loose ceiling only to catch an accidental O(n^2), not a benchmark.
    expect(perQuery).toBeLessThan(250);
  });
});
