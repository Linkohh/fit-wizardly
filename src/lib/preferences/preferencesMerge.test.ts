import { describe, expect, it } from 'vitest';
import { applyQueuedChanges } from '@/lib/preferences/preferencesMerge';
import { DEFAULT_EXERCISE_SETTINGS } from '@/lib/preferences/preferencesMigrations';
import type { PreferencesCloudSnapshot } from '@/lib/preferences/preferencesRepo';
import { createQueuedAction, type QueuedAction } from '@/lib/preferences/preferencesSyncQueue';

const collection = (id: string, name: string, exerciseIds: string[] = []) => ({
  id,
  name,
  exerciseIds,
  createdAt: '2026-12-01T00:00:00.000Z',
});

const snapshot = (overrides: Partial<PreferencesCloudSnapshot> = {}): PreferencesCloudSnapshot => ({
  favorites: [],
  collections: {},
  filterPresets: {},
  settings: DEFAULT_EXERCISE_SETTINGS,
  recentlyViewed: [],
  ...overrides,
});

const queue = (...actions: Array<Pick<QueuedAction, 'type' | 'payload'>>) => actions.map(createQueuedAction);

describe('applyQueuedChanges', () => {
  it('takes the cloud copy when nothing is waiting, and joins the recently viewed lists', () => {
    const cloud = snapshot({ favorites: ['a'], recentlyViewed: ['x', 'y'] });
    expect(applyQueuedChanges(cloud, [], snapshot({ favorites: ['b'], recentlyViewed: ['z', 'x'] }))).toEqual({
      ...cloud,
      recentlyViewed: ['z', 'x', 'y'],
    });
  });

  it('adds and removes favourites in the order they were changed', () => {
    const result = applyQueuedChanges(
      snapshot({ favorites: ['a', 'b'] }),
      queue(
        { type: 'favorite', payload: 'c' },
        { type: 'unfavorite', payload: 'a' },
        { type: 'unfavorite', payload: 'c' },
        { type: 'favorite', payload: 'c' },
      ),
      snapshot(),
    );
    expect(result.favorites).toEqual(['b', 'c']);
  });

  it('applies collection changes to the cloud version of the collection', () => {
    const result = applyQueuedChanges(
      snapshot({ collections: { c1: collection('c1', 'Legs', ['x', 'y']), c2: collection('c2', 'Old') } }),
      queue(
        { type: 'collection', payload: { action: 'create', collection: collection('c3', 'New') } },
        { type: 'collection', payload: { action: 'add', collectionId: 'c3', exerciseId: 'z' } },
        { type: 'collection', payload: { action: 'rename', collectionId: 'c1', name: 'Leg day' } },
        { type: 'collection', payload: { action: 'remove', collectionId: 'c1', exerciseId: 'x' } },
        { type: 'collection', payload: { action: 'delete', collectionId: 'c2' } },
      ),
      snapshot(),
    );
    expect(result.collections).toEqual({
      c1: collection('c1', 'Leg day', ['y']),
      c3: collection('c3', 'New', ['z']),
    });
  });

  it('keeps a collection changed here even if another device deleted it', () => {
    const result = applyQueuedChanges(
      snapshot(),
      queue({ type: 'collection', payload: { action: 'add', collectionId: 'c1', exerciseId: 'z' } }),
      snapshot({ collections: { c1: collection('c1', 'Legs', ['x', 'z']) } }),
    );
    expect(result.collections.c1.exerciseIds).toEqual(['x', 'z']);
  });

  it('changes only the settings that were changed here', () => {
    const result = applyQueuedChanges(
      snapshot({ settings: { ...DEFAULT_EXERCISE_SETTINGS, haptics: false } }),
      queue({ type: 'settings', payload: { reducedMotion: true } }),
      snapshot(),
    );
    expect(result.settings).toEqual({ ...DEFAULT_EXERCISE_SETTINGS, haptics: false, reducedMotion: true });
  });

  it('keeps restored filter presets, which are queued as an empty settings change', () => {
    const result = applyQueuedChanges(
      snapshot({ filterPresets: { cloud: 1 } }),
      queue({ type: 'settings', payload: {} }),
      snapshot({ filterPresets: { restored: 2 } }),
    );
    expect(result.filterPresets).toEqual({ cloud: 1, restored: 2 });
  });

  it('skips queue entries it cannot read', () => {
    const cloud = snapshot({ favorites: ['a'], collections: { c1: collection('c1', 'Legs') } });
    const result = applyQueuedChanges(
      cloud,
      queue(
        { type: 'favorite', payload: null },
        { type: 'collection', payload: { action: 'create' } },
        { type: 'collection', payload: { action: 'rename', collectionId: 'c1' } },
        { type: 'settings', payload: 'loud' },
      ),
      snapshot(),
    );
    expect(result).toEqual(cloud);
  });
});
