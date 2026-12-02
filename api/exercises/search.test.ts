import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from './search';
import { createTestResponse, uniqueIp, type TestResponse } from '../_lib/testResponse';

let response: TestResponse;
let ip: string;

function call(query: Record<string, unknown>, headers: Record<string, string> = {}, method = 'GET') {
  return handler({ method, query, headers: { 'x-real-ip': ip, ...headers } } as never, response as never);
}

/** A raw wger record, with the bulky fields the route must not forward. */
const rawBench = {
  id: 77,
  uuid: 'abc',
  category: { id: 11, name: 'Chest' },
  muscles: [{ id: 4, name: 'Pectoralis major', name_en: 'Chest' }],
  muscles_secondary: [{ id: 5, name: 'Anterior deltoid', name_en: 'Shoulders' }],
  equipment: [{ id: 1, name: 'Barbell' }],
  images: [{ id: 1, image: 'https://wger.de/media/x.png', license_author: 'someone' }],
  license: { id: 2, full_name: 'CC' },
  translations: [
    { id: 1, language: 1, name: 'Bankdrücken', description: '<p>de</p>' },
    { id: 2, language: 2, name: 'Bench Press', description: '<p>Press the <b>bar</b> up.</p>' },
  ],
};

const wgerReply = (results: unknown[]) => ({
  ok: true,
  json: vi.fn().mockResolvedValue({ count: results.length, next: null, previous: null, results }),
});

describe('/api/exercises/search', () => {
  beforeEach(() => {
    response = createTestResponse();
    ip = uniqueIp();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('asks wger for the normalized query and a limit, with redirects off', async () => {
    const fetchMock = vi.fn().mockResolvedValue(wgerReply([rawBench]));
    vi.stubGlobal('fetch', fetchMock);

    await call({ q: '  Bench   PRESS ' });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://wger.de/api/v2/exerciseinfo/?search=bench%20press&limit=20',
      expect.objectContaining({ redirect: 'error' })
    );
  });

  it('sends back only the fields the app shows, preferring the English translation', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(wgerReply([rawBench])));

    await call({ q: 'bench' });

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({
      results: [
        {
          id: 'wger-77',
          name: 'Bench Press',
          targetMuscles: ['Chest', 'Shoulders'],
          equipment: ['Barbell'],
          description: 'Press the bar up.',
          source: 'wger',
        },
      ],
    });
    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain('images');
    expect(serialized).not.toContain('license');
    expect(serialized).not.toContain('Bankdrücken');
  });

  it('lets the CDN keep results for an hour, and empty answers for a minute', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(wgerReply([rawBench])));
    await call({ q: 'bench' });
    expect(response.headers.get('cache-control')).toBe('public, s-maxage=3600, stale-while-revalidate=86400');

    response = createTestResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(wgerReply([])));
    await call({ q: 'zzzz' });
    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({ results: [] });
    expect(response.headers.get('cache-control')).toBe('public, s-maxage=60');
  });

  it.each([
    ['missing', undefined, 20],
    ['not a number', 'abc', 20],
    ['zero', '0', 20],
    ['negative', '-5', 20],
    ['in range', '7', 7],
    ['too large', '999', 50],
  ])('limit: %s', async (_label, limit, expected) => {
    const fetchMock = vi.fn().mockResolvedValue(wgerReply([]));
    vi.stubGlobal('fetch', fetchMock);

    await call({ q: 'bench', limit });

    expect(String(fetchMock.mock.calls[0][0])).toContain(`&limit=${expected}`);
  });

  it('caps a very long query', async () => {
    const fetchMock = vi.fn().mockResolvedValue(wgerReply([]));
    vi.stubGlobal('fetch', fetchMock);

    await call({ q: 'a'.repeat(600) });

    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain(`search=${'a'.repeat(200)}&`);
    expect(url).not.toContain('a'.repeat(201));
  });

  it.each([
    ['missing', {}],
    ['blank', { q: '   ' }],
  ])('returns 400 and does not fetch when q is %s', async (_label, query) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await call(query);

    expect(response.statusCode).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never caches errors, and hides upstream details', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await call({ q: 'bench' });
    expect(response.statusCode).toBe(502);
    expect(response.headers.has('cache-control')).toBe(false);

    response = createTestResponse();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('redirect to http://10.0.0.1/secret')));
    await call({ q: 'bench' });
    expect(response.statusCode).toBe(502);
    expect(response.body).toEqual({ error: 'Upstream request failed' });
    expect(response.headers.has('cache-control')).toBe(false);
  });

  it('answers 504 when wger does not respond in time', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
            });
          })
      )
    );

    const pending = call({ q: 'bench' });
    await vi.advanceTimersByTimeAsync(8000);
    await pending;

    expect(response.statusCode).toBe(504);
    expect(response.body).toEqual({ error: 'Upstream request timed out' });
  });

  it('survives an unexpected upstream body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: vi.fn().mockResolvedValue({ oops: true }) }));

    await call({ q: 'bench' });

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({ results: [] });
  });

  it('is behind the same guard as the other routes: origin, method and rate limit', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(wgerReply([])));

    await call({ q: 'bench' }, { origin: 'capacitor://localhost' });
    expect(response.statusCode).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('capacitor://localhost');

    response = createTestResponse();
    await call({ q: 'bench' }, { origin: 'https://evil.example' });
    expect(response.statusCode).toBe(403);

    response = createTestResponse();
    await call({ q: 'bench' }, {}, 'POST');
    expect(response.statusCode).toBe(405);

    for (let i = 0; i < 60; i += 1) {
      response = createTestResponse();
      await call({ q: 'bench' });
    }
    response = createTestResponse();
    await call({ q: 'bench' });
    expect(response.statusCode).toBe(429);
  });
});
