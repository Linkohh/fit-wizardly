import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchAllWgerExercises,
  getExerciseLibraryState,
  resetExerciseLibraryServiceForTests,
  syncExerciseLibrary,
} from '../service';
import type { WgerExerciseInfoRecord } from '../types';

vi.mock('@/lib/platform', () => ({ isNativeApp: vi.fn(() => false) }));

const fetchMock = vi.fn<typeof fetch>();

function wgerRecord(id: number, name = `Live Exercise ${id}`): WgerExerciseInfoRecord {
  return {
    id,
    uuid: `uuid-${id}`,
    created: '2025-01-01T00:00:00.000Z',
    last_update: '2025-01-01T00:00:00.000Z',
    last_update_global: '2025-01-01T00:00:00.000Z',
    category: { id: 10, name: 'Strength' },
    muscles: [],
    muscles_secondary: [],
    equipment: [],
    license: null,
    license_author: null,
    images: [],
    translations: [
      {
        id,
        uuid: `translation-${id}`,
        name,
        exercise: id,
        description: '',
        created: '2025-01-01T00:00:00.000Z',
        language: 2,
        aliases: [],
        notes: [],
        license: null,
        license_title: '',
        license_object_url: '',
        license_author: null,
        license_author_url: '',
        license_derivative_source_url: '',
        author_history: [],
      },
    ],
    variations: null,
    videos: [],
    author_history: [],
    total_authors_history: [],
  } as unknown as WgerExerciseInfoRecord;
}

interface ServerOptions {
  total: number;
  /** Largest page the fake wger will return, whatever `limit` asks for. */
  cap?: number;
  delayMs?: number;
  name?: (id: number) => string;
  failOffsetOnce?: number;
  failOffsetAlways?: number;
}

/** A fake wger behind /api/proxy-wger that records every page request. */
function serveWger(options: ServerOptions) {
  const { total, cap = 100, delayMs = 0, name, failOffsetOnce, failOffsetAlways } = options;
  const requests: number[] = [];
  let inFlight = 0;
  let peak = 0;
  let failedOnce = false;

  fetchMock.mockImplementation(async (input) => {
    const inner = new URL(decodeURIComponent(String(input).split('url=')[1]));
    const offset = Number(inner.searchParams.get('offset') ?? 0);
    const limit = Math.min(Number(inner.searchParams.get('limit') ?? cap), cap);
    requests.push(offset);
    inFlight += 1;
    peak = Math.max(peak, inFlight);
    try {
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
      if (offset === failOffsetAlways || (offset === failOffsetOnce && !failedOnce)) {
        failedOnce = failedOnce || offset === failOffsetOnce;
        throw new Error('network blip');
      }
      const results = [];
      for (let id = offset + 1; id <= Math.min(offset + limit, total); id += 1) {
        results.push(wgerRecord(id, name?.(id)));
      }
      const nextOffset = offset + limit;
      const body = {
        count: total,
        next:
          nextOffset < total
            ? `https://wger.de/api/v2/exerciseinfo/?limit=${limit}&offset=${nextOffset}`
            : null,
        previous: null,
        results,
      };
      return new Response(JSON.stringify(body), { status: 200 });
    } finally {
      inFlight -= 1;
    }
  });

  return { requests, peak: () => peak };
}

describe('live catalog sync: fetching', () => {
  beforeEach(() => {
    resetExerciseLibraryServiceForTests();
    window.localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    resetExerciseLibraryServiceForTests();
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('fetches the pages after the first three at a time, and returns every record in order', async () => {
    const server = serveWger({ total: 850, delayMs: 10 });

    const records = await fetchAllWgerExercises();

    expect(records).toHaveLength(850);
    expect(records.map((record) => record.id)).toEqual(Array.from({ length: 850 }, (_, i) => i + 1));
    expect(server.requests[0]).toBe(0); // the first page goes alone
    expect([...server.requests].sort((a, b) => a - b)).toEqual([0, 100, 200, 300, 400, 500, 600, 700, 800]);
    expect(server.peak()).toBe(3);
  });

  it('steps by the offset in wger\'s own next link when it caps the page size', async () => {
    const server = serveWger({ total: 450, cap: 50 });

    const records = await fetchAllWgerExercises();

    expect(records).toHaveLength(450);
    expect([...server.requests].sort((a, b) => a - b)).toEqual([0, 50, 100, 150, 200, 250, 300, 350, 400]);
  });

  it('needs only one request for a catalog that fits one page', async () => {
    const server = serveWger({ total: 40 });

    expect(await fetchAllWgerExercises()).toHaveLength(40);
    expect(server.requests).toEqual([0]);
  });

  it('retries a page that failed once, and carries on', async () => {
    const server = serveWger({ total: 450, failOffsetOnce: 200 });

    const records = await fetchAllWgerExercises();

    expect(records).toHaveLength(450);
    expect(server.requests.filter((offset) => offset === 200)).toHaveLength(2);
  });

  it('fails the whole sync when a page still fails after its retry, so a partial catalog is never used', async () => {
    const server = serveWger({ total: 450, failOffsetAlways: 200 });

    await expect(fetchAllWgerExercises()).rejects.toThrow('network blip');
    expect(server.requests.filter((offset) => offset === 200)).toHaveLength(2);
  });

  it('does not retry the first page', async () => {
    fetchMock.mockRejectedValue(new Error('Load failed'));

    await expect(fetchAllWgerExercises()).rejects.toThrow('Load failed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    { total: 100 * 40 },
    { total: Number.MAX_SAFE_INTEGER },
    { total: 500, cap: 10 },
  ])('refuses excessive pagination before fetching extra pages for %j', async (options) => {
    const server = serveWger(options);

    await expect(fetchAllWgerExercises()).rejects.toThrow(/page limit/i);
    expect(server.requests).toEqual([0]);
  });

  it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1])('rejects invalid record count %i', async (total) => {
    const server = serveWger({ total });

    await expect(fetchAllWgerExercises()).rejects.toThrow(/response shape/i);
    expect(server.requests).toEqual([0]);
  });

  it.each([
    { count: 3, id: 2, expected: /count changed/i },
    { count: 2, id: 1, expected: /duplicate/i },
    { count: 2, id: -1, expected: /invalid/i },
  ])('rejects inconsistent pages with count $count and ID $id', async ({ count, id, expected }) => {
    const first = { count: 2, next: '?offset=1', results: [wgerRecord(1)] };
    const second = { count, next: null, results: [wgerRecord(id)] };
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify(first)))
      .mockResolvedValueOnce(new Response(JSON.stringify(second)));

    await expect(fetchAllWgerExercises()).rejects.toThrow(expected);
  });

  it('rejects a catalog that comes back short', async () => {
    fetchMock.mockImplementation(async () =>
      new Response(
        JSON.stringify({ count: 300, next: null, previous: null, results: [wgerRecord(1)] }),
        { status: 200 }
      )
    );

    await expect(fetchAllWgerExercises()).rejects.toThrow(/fewer records than expected/i);
  });
});

describe('live catalog sync: applying the result', () => {
  beforeEach(() => {
    resetExerciseLibraryServiceForTests();
    window.localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    resetExerciseLibraryServiceForTests();
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('keeps the same objects for unchanged exercises across refreshes', async () => {
    serveWger({ total: 220 });
    await syncExerciseLibrary({ force: true });
    const first = getExerciseLibraryState().records;
    expect(first).toHaveLength(220);

    serveWger({ total: 220, name: (id) => (id === 7 ? 'Renamed Exercise' : `Live Exercise ${id}`) });
    await syncExerciseLibrary({ force: true });
    const second = getExerciseLibraryState().records;

    expect(second).not.toBe(first);
    expect(second[0]).toBe(first[0]);
    expect(second[100]).toBe(first[100]);
    expect(second[6]).not.toBe(first[6]);
    expect(second[6].name).toBe('Renamed Exercise');
  });

  it('keeps the very same list when nothing changed, while the sync time still moves forward', async () => {
    serveWger({ total: 220 });
    await syncExerciseLibrary({ force: true });
    const first = getExerciseLibraryState();

    await new Promise((resolve) => setTimeout(resolve, 5));
    serveWger({ total: 220 });
    await syncExerciseLibrary({ force: true });
    const second = getExerciseLibraryState();

    expect(second.records).toBe(first.records);
    expect(second.lastSyncedAt).not.toBe(first.lastSyncedAt);
    expect(second.syncStatus).toBe('ready');
  });

  it('swaps the new catalog in when the browser is idle, not before', async () => {
    const callbacks: Array<() => void> = [];
    vi.stubGlobal('requestIdleCallback', (callback: () => void) => callbacks.push(callback));
    serveWger({ total: 220 });

    const sync = syncExerciseLibrary({ force: true });
    await vi.waitFor(() => expect(callbacks).toHaveLength(1));
    expect(getExerciseLibraryState().records).toHaveLength(0); // fetched and checked, not yet shown

    callbacks[0]();
    await sync;

    expect(getExerciseLibraryState().records).toHaveLength(220);
    expect(getExerciseLibraryState().source).toBe('live');
  });

  it('logs the technical reason to the console once per distinct failure, not onto the page', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchMock.mockRejectedValue(new Error('Load failed'));

    await syncExerciseLibrary({ force: true });
    await syncExerciseLibrary({ force: true });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Load failed'));

    fetchMock.mockRejectedValue(new Error('Failed to fetch'));
    await syncExerciseLibrary({ force: true });
    expect(warn).toHaveBeenCalledTimes(2);

    warn.mockRestore();
  });
});
