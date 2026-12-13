import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiCache } from '@/lib/offlineSupport';
import {
  cachedExerciseSearch,
  EXERCISE_SEARCH_DISABLED_TTL_MS,
  EXERCISE_SEARCH_EMPTY_TTL_MS,
  normalizeExerciseSearchQuery,
} from './searchCache';

const fetchMock = vi.fn<typeof fetch>();

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

const ninjasHit = {
  results: [
    { id: 'api-ninjas:row', name: 'Cable Row', targetMuscles: ['back'], equipment: ['cable'], source: 'api-ninjas' },
  ],
};

const calls = () => fetchMock.mock.calls;
const requestedUrl = (index = 0) => decodeURIComponent(String(calls()[index][0]));

describe('cachedExerciseSearch', () => {
  beforeEach(() => {
    apiCache.clear();
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => json(ninjasHit));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('asks only API Ninjas, through our own function', async () => {
    const results = await cachedExerciseSearch('cable row');

    expect(results).toEqual([expect.objectContaining({ id: 'api-ninjas:row', source: 'api-ninjas' })]);
    expect(calls()).toHaveLength(1);
    expect(requestedUrl()).toContain('/api/exercise-search-ninjas?name=cable+row');
  });

  it('fetches once for queries that differ only in case and spacing', async () => {
    const first = await cachedExerciseSearch('Cable  Row');
    const second = await cachedExerciseSearch('  cable row ');

    expect(second).toEqual(first);
    expect(calls()).toHaveLength(1);
  });

  it('shares one request between identical searches that overlap', async () => {
    const [first, second] = await Promise.all([cachedExerciseSearch('Cable'), cachedExerciseSearch('  cable ')]);

    expect(first).toEqual(second);
    expect(calls()).toHaveLength(1);
  });

  it('does not cache a failed fetch', async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new Error('Load failed')));

    expect(await cachedExerciseSearch('row')).toEqual([]);
    expect(await cachedExerciseSearch('row')).toEqual([expect.objectContaining({ id: 'api-ninjas:row' })]);
    expect(calls()).toHaveLength(2);
  });

  it('pauses all queries on a keyless deployment, then checks again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    fetchMock.mockImplementationOnce(() => json({ enabled: false, results: [] }));

    expect(await cachedExerciseSearch('press')).toEqual([]);
    expect(await cachedExerciseSearch('row')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + EXERCISE_SEARCH_DISABLED_TTL_MS + 1);
    expect(await cachedExerciseSearch('row')).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([{}, { results: null }, { results: [{ name: 'bad' }] }])(
    'does not remember malformed responses as a miss for %j',
    async (body) => {
      fetchMock.mockImplementationOnce(() => json(body));
      expect(await cachedExerciseSearch('row')).toEqual([]);
      expect(await cachedExerciseSearch('row')).toHaveLength(1);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    }
  );

  it('does not cache an error response, such as a rate limit', async () => {
    fetchMock.mockImplementationOnce(() => json({ error: 'limit' }, 429));

    expect(await cachedExerciseSearch('row')).toEqual([]);
    await cachedExerciseSearch('row');
    expect(calls()).toHaveLength(2);
  });

  it('remembers a confirmed empty answer for 45 seconds, then asks again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    fetchMock.mockImplementation(() => json({ results: [] }));

    expect(await cachedExerciseSearch('zzzz')).toEqual([]);
    expect(await cachedExerciseSearch('zzzz')).toEqual([]);
    expect(calls()).toHaveLength(1); // the second answer came from the empty-result memory

    vi.setSystemTime(Date.now() + EXERCISE_SEARCH_EMPTY_TTL_MS + 1);
    await cachedExerciseSearch('zzzz');
    expect(calls()).toHaveLength(2);
  });

  it('returns nothing for an empty or whitespace query without fetching', async () => {
    expect(await cachedExerciseSearch('')).toEqual([]);
    expect(await cachedExerciseSearch('   \n\t ')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('truncates a very long query to 200 characters before fetching', async () => {
    await cachedExerciseSearch('a'.repeat(600));

    const url = requestedUrl();
    expect(url).toContain(`name=${'a'.repeat(200)}`);
    expect(url).not.toContain('a'.repeat(201));
  });

  it('handles special characters without throwing', async () => {
    fetchMock.mockImplementation(() => json({ results: [] }));

    await expect(cachedExerciseSearch('50% & <b>"curl"</b> #1 ?x=1 💪')).resolves.toEqual([]);
    expect(String(calls()[0][0])).not.toMatch(/[<>"# ]/);
  });

  it('fetches again after ten minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await cachedExerciseSearch('row');
    vi.setSystemTime(Date.now() + 10 * 60 * 1000 + 1);
    await cachedExerciseSearch('row');

    expect(calls()).toHaveLength(2);
  });

  it('can be retried after a search that failed while another waited on it', async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    const [first, second] = await Promise.all([cachedExerciseSearch('row'), cachedExerciseSearch('row')]);

    expect(first).toEqual([]);
    expect(second).toEqual([]);
    expect(await cachedExerciseSearch('row')).toHaveLength(1);
  });
});

describe('normalizeExerciseSearchQuery', () => {
  it('trims, lowercases and collapses whitespace', () => {
    expect(normalizeExerciseSearchQuery('  Bench \t  PRESS ')).toBe('bench press');
  });
});
