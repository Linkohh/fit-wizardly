import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiNinjasExerciseAdapter, getAdapters } from './exerciseApiAdapter';
import { isNativeApp } from '@/lib/platform';

vi.mock('@/lib/platform', () => ({
  isNativeApp: vi.fn(() => false),
}));

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

describe('exercise API adapters use apiUrl()', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.mocked(isNativeApp).mockReturnValue(false);
  });

  it('there is no wger search adapter: wger cannot search by text, so only API Ninjas is offered', () => {
    expect(Object.keys(getAdapters())).toEqual(['apiNinjas']);
  });

  it('ApiNinjasExerciseAdapter goes through our own function on the web', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ results: [] }));

    await new ApiNinjasExerciseAdapter().search('bench press');

    expect(fetchMock.mock.calls[0][0]).toBe('/api/exercise-search-ninjas?name=bench+press');
  });

  it('ApiNinjasExerciseAdapter prefixes the deployed origin on native', async () => {
    vi.mocked(isNativeApp).mockReturnValue(true);
    vi.stubEnv('VITE_PUBLIC_APP_ORIGIN', 'https://fitwizard.app');
    fetchMock.mockResolvedValueOnce(jsonResponse({ results: [] }));

    await new ApiNinjasExerciseAdapter().search('press');

    expect(fetchMock.mock.calls[0][0]).toBe('https://fitwizard.app/api/exercise-search-ninjas?name=press');
  });

  it('ApiNinjasExerciseAdapter rejects on HTTP and network errors, so "failed" is not "nothing found"', async () => {
    fetchMock.mockResolvedValueOnce(new Response('limit', { status: 429 }));
    await expect(new ApiNinjasExerciseAdapter().search('press')).rejects.toThrow(/429/);

    fetchMock.mockRejectedValueOnce(new Error('Load failed'));
    await expect(new ApiNinjasExerciseAdapter().search('press')).rejects.toThrow('Load failed');
  });

  it('ApiNinjasExerciseAdapter resolves [] for a genuine empty answer and an empty query', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ results: [] }));
    expect(await new ApiNinjasExerciseAdapter().search('press')).toEqual([]);

    expect(await new ApiNinjasExerciseAdapter().search('   ')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ApiNinjasExerciseAdapter stops when the caller aborts', async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({ results: [] })));

    await new ApiNinjasExerciseAdapter().search('row', controller.signal);
    const signal = fetchMock.mock.calls[0][1]?.signal as AbortSignal;

    expect(signal.aborted).toBe(false);
    controller.abort();
    expect(signal.aborted).toBe(true);
  });

  it('ApiNinjasExerciseAdapter drops malformed rows instead of passing them on', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        results: [
          { id: 'api-ninjas:row', name: 'Cable Row', targetMuscles: ['back'], source: 'api-ninjas' },
          { id: 5, name: 'No id string' },
          null,
          { id: 'x', name: 'Wrong source', targetMuscles: [], source: 'wger' },
        ],
      })
    );

    const results = await new ApiNinjasExerciseAdapter().search('row');

    expect(results?.map((item) => item.name)).toEqual(['Cable Row']);
  });
});
