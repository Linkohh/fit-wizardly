import { describe, expect, it } from 'vitest';
import { buildCatalogView, getSetupScores } from '../catalogView';
import type { ExerciseLibraryFilterState, ExerciseLibraryRecord } from '../types';

const ALL: ExerciseLibraryFilterState = { search: '', category: 'all', muscle: 'all', equipment: 'all' };

function record(id: number, name: string, overrides: Partial<ExerciseLibraryRecord> = {}): ExerciseLibraryRecord {
  const base: ExerciseLibraryRecord = {
    id: `wger:${id}`,
    source: 'wger',
    sourceId: id,
    sourceUuid: `uuid-${id}`,
    slug: `exercise-${id}`,
    name,
    description: '',
    category: { id: 'strength', name: 'Strength', slug: 'strength' },
    primaryMuscles: ['Chest'],
    secondaryMuscles: [],
    equipment: ['Barbell'],
    imageUrl: null,
    imageUrls: [],
    licenseInfo: null,
    aliases: [],
    localizedContent: {},
    searchText: '',
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
    ...overrides,
  };
  // Search text mirrors the record's own fields, as the real normalizer builds it.
  return {
    ...base,
    searchText:
      overrides.searchText ??
      [base.name, ...base.primaryMuscles, ...base.secondaryMuscles, ...base.equipment].join(' ').toLowerCase(),
  };
}

const records = [
  record(1, 'Alpha Press'),
  record(2, 'Bravo Row', { primaryMuscles: ['Back'], equipment: ['Cable'], category: { id: 'cardio', name: 'Cardio', slug: 'cardio' } }),
  record(3, 'Charlie Curl', { primaryMuscles: ['Biceps'], secondaryMuscles: ['Forearms'], equipment: ['Dumbbell'] }),
  record(4, 'Delta Press'),
];
const names = (list: ExerciseLibraryRecord[]) => list.map((item) => item.name);

describe('buildCatalogView ordering without a search', () => {
  it('keeps catalog order by default', () => {
    expect(names(buildCatalogView(records, { filters: ALL }))).toEqual([
      'Alpha Press',
      'Bravo Row',
      'Charlie Curl',
      'Delta Press',
    ]);
  });

  it('puts favorites first, then exercises that fit the setup, then the rest', () => {
    const view = buildCatalogView(records, {
      filters: ALL,
      favoriteIds: new Set(['wger:4']),
      setupScores: new Map([['wger:3', 6]]),
    });

    expect(names(view)).toEqual(['Delta Press', 'Charlie Curl', 'Alpha Press', 'Bravo Row']);
  });

  it('does not mutate the catalog it was given', () => {
    const input = [...records];
    buildCatalogView(input, { filters: ALL, favoriteIds: new Set(['wger:4']) });

    expect(input).toEqual(records);
  });
});

describe('buildCatalogView with a search', () => {
  it('ranks by relevance, ignoring catalog order', () => {
    const view = buildCatalogView(records, { filters: { ...ALL, search: 'delta' } });

    expect(names(view)).toEqual(['Delta Press']);
  });

  it('lets a favorite win a tie between equally relevant results', () => {
    const view = buildCatalogView(records, {
      filters: { ...ALL, search: 'press' },
      favoriteIds: new Set(['wger:4']),
    });

    expect(names(view)).toEqual(['Delta Press', 'Alpha Press']);
  });

  it('never lets a favorite outrank a clearly better match', () => {
    const view = buildCatalogView(records, {
      filters: { ...ALL, search: 'alpha press' },
      favoriteIds: new Set(['wger:4']),
    });

    expect(names(view)[0]).toBe('Alpha Press');
  });
});

describe('buildCatalogView filters', () => {
  it('filters by category, muscle (primary or secondary) and equipment', () => {
    expect(names(buildCatalogView(records, { filters: { ...ALL, category: 'cardio' } }))).toEqual(['Bravo Row']);
    expect(names(buildCatalogView(records, { filters: { ...ALL, muscle: 'forearms' } }))).toEqual(['Charlie Curl']);
    expect(names(buildCatalogView(records, { filters: { ...ALL, equipment: 'Cable' } }))).toEqual(['Bravo Row']);
  });

  it('combines filters with a search', () => {
    const view = buildCatalogView(records, { filters: { ...ALL, search: 'press', muscle: 'chest', equipment: 'barbell' } });

    expect(names(view)).toEqual(['Alpha Press', 'Delta Press']);
  });

  it('only favorites: uses the live set, so an un-favorited card disappears at once', () => {
    const view = buildCatalogView(records, {
      filters: ALL,
      onlyFavorites: true,
      favoriteIds: new Set(['wger:1']), // ordering snapshot, stale
      liveFavoriteIds: new Set(['wger:2']),
    });

    expect(names(view)).toEqual(['Bravo Row']);
  });

  it('only exercises that fit the setup', () => {
    const view = buildCatalogView(records, {
      filters: ALL,
      onlyFitsSetup: true,
      setupScores: new Map([['wger:3', 4]]),
    });

    expect(names(view)).toEqual(['Charlie Curl']);
  });

  it('returns nothing, not everything, when "fits my setup" has no setup', () => {
    expect(buildCatalogView(records, { filters: ALL, onlyFitsSetup: true })).toEqual([]);
  });

  it('filters down to curated 3D exercises when only3D is enabled', () => {
    const withMapped = [...records, record(73, 'Bench Press')];
    const view = buildCatalogView(withMapped, {
      filters: ALL,
      only3D: true,
    });

    expect(names(view)).toEqual(['Bench Press']);
  });
});

describe('getSetupScores', () => {
  it('scores muscles at 4 and equipment at 2, and leaves out records that fit nothing', () => {
    const scores = getSetupScores(records, ['chest', 'upper_back'], ['barbell']);

    expect(scores.get('wger:1')).toBe(6); // chest + barbell
    expect(scores.has('wger:2')).toBe(false); // back, cable: neither wanted
    expect(scores.get('wger:4')).toBe(6);
  });

  it('is empty when there is no setup', () => {
    expect(getSetupScores(records, [], []).size).toBe(0);
  });
});
