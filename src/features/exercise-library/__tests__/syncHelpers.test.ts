import { afterEach, describe, expect, it, vi } from 'vitest';
import { mapWithConcurrency, reuseUnchangedRecords, whenIdle } from '../syncHelpers';
import type { ExerciseLibraryRecord } from '../types';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('mapWithConcurrency', () => {
  it('never runs more than the limit at once, and returns results in input order', async () => {
    let running = 0;
    let peak = 0;
    const delays = [30, 5, 20, 1, 10, 15, 2];

    const results = await mapWithConcurrency(delays, 3, async (delay, index) => {
      running += 1;
      peak = Math.max(peak, running);
      await wait(delay);
      running -= 1;
      return `item-${index}`;
    });

    expect(peak).toBe(3);
    expect(results).toEqual(delays.map((_, index) => `item-${index}`));
  });

  it('handles an empty list, a limit above the item count, and a nonsense limit', async () => {
    expect(await mapWithConcurrency([], 3, async () => 'x')).toEqual([]);
    expect(await mapWithConcurrency([1, 2], 10, async (n) => n * 2)).toEqual([2, 4]);
    expect(await mapWithConcurrency([1, 2, 3], 0, async (n) => n)).toEqual([1, 2, 3]);
  });

  it('stops starting new work after the first failure and rejects with that error', async () => {
    const started: number[] = [];

    await expect(
      mapWithConcurrency([1, 2, 3, 4, 5, 6], 2, async (n) => {
        started.push(n);
        await wait(5);
        if (n === 2) throw new Error('page 2 failed');
        return n;
      })
    ).rejects.toThrow('page 2 failed');

    await wait(30);
    expect(started.length).toBeLessThan(6);
  });
});

function record(id: number, overrides: Partial<ExerciseLibraryRecord> = {}): ExerciseLibraryRecord {
  return {
    id: `wger:${id}`,
    source: 'wger',
    sourceId: id,
    sourceUuid: `uuid-${id}`,
    slug: `exercise-${id}`,
    name: `Exercise ${id}`,
    description: 'Text.',
    category: { id: 'strength', name: 'Strength', slug: 'strength' },
    primaryMuscles: ['Chest'],
    secondaryMuscles: [],
    equipment: ['Barbell'],
    imageUrl: null,
    imageUrls: ['https://wger.de/media/a.png'],
    licenseInfo: null,
    aliases: ['Alias'],
    localizedContent: { es: { name: 'Ejercicio', description: '', aliases: [] } },
    searchText: 'exercise',
    lastSyncedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('reuseUnchangedRecords', () => {
  const previous = [record(1), record(2), record(3)];

  it('returns the very same array when nothing changed, even though every sync timestamp is new', () => {
    const next = previous.map((item) => ({ ...item, lastSyncedAt: '2026-06-01T00:00:00.000Z' }));

    expect(reuseUnchangedRecords(previous, next)).toBe(previous);
  });

  it('keeps the old object for unchanged records and takes the new one for changed records', () => {
    const next = [
      { ...record(1), lastSyncedAt: 'new' },
      { ...record(2, { name: 'Renamed' }), lastSyncedAt: 'new' },
      { ...record(3), lastSyncedAt: 'new' },
    ];

    const merged = reuseUnchangedRecords(previous, next);

    expect(merged).not.toBe(previous);
    expect(merged[0]).toBe(previous[0]);
    expect(merged[1]).toBe(next[1]);
    expect(merged[1].name).toBe('Renamed');
    expect(merged[2]).toBe(previous[2]);
  });

  it('notices changes deep inside a record', () => {
    const changed = { ...record(1), imageUrls: ['https://wger.de/media/b.png'] };
    const nested = {
      ...record(2),
      localizedContent: { es: { name: 'Otro', description: '', aliases: [] } },
    };

    const merged = reuseUnchangedRecords(previous, [changed, nested, record(3)]);

    expect(merged[0]).toBe(changed);
    expect(merged[1]).toBe(nested);
    expect(merged[2]).toBe(previous[2]);
  });

  it('follows the new list: added, removed and reordered records', () => {
    const merged = reuseUnchangedRecords(previous, [record(3), record(4), record(1)]);

    expect(merged.map((item) => item.id)).toEqual(['wger:3', 'wger:4', 'wger:1']);
    expect(merged[0]).toBe(previous[2]);
    expect(merged[2]).toBe(previous[0]);
  });

  it('uses the new list as is when there is nothing to reuse', () => {
    const next = [record(1)];

    expect(reuseUnchangedRecords([], next)).toBe(next);
  });
});

describe('whenIdle', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves at once where requestIdleCallback does not exist', async () => {
    vi.stubGlobal('requestIdleCallback', undefined);

    await expect(whenIdle()).resolves.toBeUndefined();
  });

  it('waits for the idle callback, with a timeout', async () => {
    let idle: () => void = () => undefined;
    const request = vi.fn((callback: () => void) => {
      idle = callback;
      return 1;
    });
    vi.stubGlobal('requestIdleCallback', request);

    let resolved = false;
    const pending = whenIdle(1500).then(() => {
      resolved = true;
    });
    await Promise.resolve();
    expect(resolved).toBe(false);
    expect(request).toHaveBeenCalledWith(expect.any(Function), { timeout: 1500 });

    idle();
    await pending;
    expect(resolved).toBe(true);
  });
});
