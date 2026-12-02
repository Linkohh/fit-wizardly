import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiCache } from '@/lib/offlineSupport';
import {
  cachedExerciseSearch,
  EXERCISE_SEARCH_EMPTY_TTL_MS,
  EXERCISE_SEARCH_HEDGE_DELAY_MS,
} from './searchCache';

const fetchMock = vi.fn<typeof fetch>();

const json = (body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));

const wgerHit = {
  count: 1,
  next: null,
  previous: null,
  results: [
    { id: 77, name: 'Bench Press', description: '', muscles: [], muscles_secondary: [], equipment: [], translations: [] },
  ],
};
const wgerEmpty = { count: 0, next: null, previous: null, results: [] };
const ninjasHit = {
  results: [
    { id: 'api-ninjas:row', name: 'Cable Row', targetMuscles: ['back'], equipment: ['cable'], source: 'api-ninjas' },
  ],
};

const decoded = (input: unknown) => decodeURIComponent(String(input));
const isWger = (input: unknown) => decoded(input).includes('/exerciseinfo/');
const isNinjas = (input: unknown) => decoded(input).includes('/api/exercise-search-ninjas');
const wgerCalls = () => fetchMock.mock.calls.filter(([input]) => isWger(input));
const ninjasCalls = () => fetchMock.mock.calls.filter(([input]) => isNinjas(input));

/** A request that never answers on its own, but rejects when aborted (like a real fetch). */
function hangingUntilAborted(init?: RequestInit) {
  return new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  });
}

describe('cachedExerciseSearch: providers', () => {
  beforeEach(() => {
    apiCache.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('never calls API Ninjas when wger has results', async () => {
    fetchMock.mockImplementation((input) => (isWger(input) ? json(wgerHit) : json(ninjasHit)));

    const results = await cachedExerciseSearch('bench');

    expect(results[0]).toEqual(expect.objectContaining({ id: 'wger-77' }));
    expect(ninjasCalls()).toHaveLength(0);
  });

  it('falls back to API Ninjas straight away when wger is empty', async () => {
    fetchMock.mockImplementation((input) => (isWger(input) ? json(wgerEmpty) : json(ninjasHit)));

    const results = await cachedExerciseSearch('cable row');

    expect(results).toEqual([expect.objectContaining({ id: 'api-ninjas:row' })]);
    expect(ninjasCalls()).toHaveLength(1);
  });

  it('falls back to API Ninjas when wger fails', async () => {
    fetchMock.mockImplementation((input) =>
      isWger(input) ? Promise.resolve(new Response('bad', { status: 502 })) : json(ninjasHit)
    );

    expect(await cachedExerciseSearch('cable row')).toEqual([expect.objectContaining({ id: 'api-ninjas:row' })]);
  });

  it('starts API Ninjas only after the hedge delay when wger is slow, and aborts the loser', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let wgerSignal: AbortSignal | undefined;
    fetchMock.mockImplementation((input, init) => {
      if (isWger(input)) {
        wgerSignal = init?.signal ?? undefined;
        return hangingUntilAborted(init);
      }
      return json(ninjasHit);
    });

    const pending = cachedExerciseSearch('cable row');
    await vi.advanceTimersByTimeAsync(EXERCISE_SEARCH_HEDGE_DELAY_MS - 1);
    expect(ninjasCalls()).toHaveLength(0); // still waiting on wger

    await vi.advanceTimersByTimeAsync(1);
    const results = await pending;

    expect(ninjasCalls()).toHaveLength(1);
    expect(results).toEqual([expect.objectContaining({ id: 'api-ninjas:row' })]);
    expect(wgerSignal?.aborted).toBe(true);
  });

  it('lets a slow wger win when it answers after the hedge started but first', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let answerWger: (response: Response) => void = () => undefined;
    fetchMock.mockImplementation((input, init) => {
      if (isWger(input)) {
        return new Promise<Response>((resolve, reject) => {
          answerWger = resolve;
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        });
      }
      return hangingUntilAborted(init); // Ninjas never answers
    });

    const pending = cachedExerciseSearch('bench');
    await vi.advanceTimersByTimeAsync(EXERCISE_SEARCH_HEDGE_DELAY_MS);
    answerWger(new Response(JSON.stringify(wgerHit), { status: 200 }));

    expect(await pending).toEqual([expect.objectContaining({ id: 'wger-77' })]);
  });

  it('shares one request between identical searches that overlap', async () => {
    fetchMock.mockImplementation((input) => (isWger(input) ? json(wgerHit) : json(ninjasHit)));

    const [first, second] = await Promise.all([
      cachedExerciseSearch('Bench'),
      cachedExerciseSearch('  bench '),
    ]);

    expect(first).toEqual(second);
    expect(wgerCalls()).toHaveLength(1);
  });
});

describe('cachedExerciseSearch: empty and failed results', () => {
  beforeEach(() => {
    apiCache.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('remembers a confirmed empty result for 45 seconds, then asks again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    fetchMock.mockImplementation((input) => (isWger(input) ? json(wgerEmpty) : json({ results: [] })));

    expect(await cachedExerciseSearch('zzzz')).toEqual([]);
    const callsAfterFirst = fetchMock.mock.calls.length;
    expect(await cachedExerciseSearch('zzzz')).toEqual([]);
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirst); // answered from the negative cache

    vi.setSystemTime(Date.now() + EXERCISE_SEARCH_EMPTY_TTL_MS + 1);
    await cachedExerciseSearch('zzzz');
    expect(fetchMock.mock.calls.length).toBeGreaterThan(callsAfterFirst);
  });

  it('does not remember an empty result when a provider failed', async () => {
    fetchMock.mockImplementation((input) =>
      isWger(input) ? json(wgerEmpty) : Promise.resolve(new Response('limit', { status: 429 }))
    );

    await cachedExerciseSearch('zzzz');
    await cachedExerciseSearch('zzzz');

    expect(wgerCalls()).toHaveLength(2); // asked again, nothing was cached
  });

  it('does not remember anything when every provider fails', async () => {
    fetchMock.mockImplementation(() => Promise.reject(new Error('offline')));

    expect(await cachedExerciseSearch('bench')).toEqual([]);
    expect(await cachedExerciseSearch('bench')).toEqual([]);
    expect(wgerCalls()).toHaveLength(2);
  });

  it('can be retried after an in-flight search fails', async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new Error('Load failed')));
    fetchMock.mockImplementationOnce(() => Promise.reject(new Error('Load failed')));
    expect(await cachedExerciseSearch('bench')).toEqual([]);

    fetchMock.mockImplementation((input) => (isWger(input) ? json(wgerHit) : json(ninjasHit)));
    expect(await cachedExerciseSearch('bench')).toEqual([expect.objectContaining({ id: 'wger-77' })]);
  });
});
