import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from './proxy-wger';
import { createTestResponse, uniqueIp, type TestResponse } from './_lib/testResponse';

let response: TestResponse;
let ip: string;

function call(query: Record<string, unknown>, headers: Record<string, string> = {}, method = 'GET') {
  return handler({ method, query, headers: { 'x-real-ip': ip, ...headers } } as never, response as never);
}

describe('/api/proxy-wger', () => {
  beforeEach(() => {
    response = createTestResponse();
    ip = uniqueIp();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('fetches allowed wger URLs with redirect: error', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ results: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await call({ url: 'https://wger.de/api/v2/exerciseinfo/?limit=100' });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://wger.de/api/v2/exerciseinfo/?limit=100',
      expect.objectContaining({ redirect: 'error' })
    );
    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({ results: [] });
  });

  it.each([
    ['another host', 'https://evil.example/api/v2/'],
    ['plain http', 'http://wger.de/api/v2/exerciseinfo/'],
    ['a look-alike host', 'https://wger.de.evil.example/'],
    ['a different endpoint', 'https://wger.de/api/v2/user/'],
    ['a nonstandard port', 'https://wger.de:8443/api/v2/exerciseinfo/'],
    ['embedded credentials', 'https://username@wger.de/api/v2/exerciseinfo/'],
    ['a fragment', 'https://wger.de/api/v2/exerciseinfo/#fragment'],
  ])('refuses %s with a 403 and never fetches', async (_label, url) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await call({ url });

    expect(response.statusCode).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows the last catalog page on the alternate public origin', async () => {
    const url = 'https://www.wger.de/api/v2/exerciseinfo/?limit=100&offset=2900';
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [] }) });
    vi.stubGlobal('fetch', fetchMock);
    await call({ url });
    expect(fetchMock).toHaveBeenCalledWith(url, expect.objectContaining({ redirect: 'error' }));
    expect(response.statusCode).toBe(200);
  });

  it.each([
    'search=bench',
    'limit=0',
    'limit=101',
    'limit=2&limit=3',
    'offset=2901',
    'offset=-1',
    'offset=1.5',
    'offset=1e3',
    'offset=',
    'offset=0&offset=10',
  ])('rejects invalid catalog parameters %s before fetching', async (query) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await call({ url: `https://wger.de/api/v2/exerciseinfo/?${query}` });
    expect(response.statusCode).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 400 for a missing or malformed url', async () => {
    await call({});
    expect(response.statusCode).toBe(400);

    response = createTestResponse();
    await call({ url: 'not a url' });
    expect(response.statusCode).toBe(400);

    response = createTestResponse();
    const url = 'https://wger.de/api/v2/exerciseinfo/';
    await call({ url: [url, url] });
    expect(response.statusCode).toBe(400);
  });

  it('returns a generic error, not the upstream message, when fetch throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('redirect to http://10.0.0.1/secret')));

    await call({ url: 'https://wger.de/api/v2/exerciseinfo/' });

    expect(response.statusCode).toBe(502);
    expect(response.body).toEqual({ error: 'Upstream request failed' });
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain('secret');
  });

  it('lets the CDN cache successful responses, and never errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [] }) }));
    await call({ url: 'https://wger.de/api/v2/exerciseinfo/' });
    expect(response.headers.get('cache-control')).toBe(
      'public, s-maxage=86400, stale-while-revalidate=604800'
    );

    response = createTestResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await call({ url: 'https://wger.de/api/v2/exerciseinfo/' });
    expect(response.headers.has('cache-control')).toBe(false);
  });

  it('answers 504 when the upstream does not respond in time', async () => {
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

    const pending = call({ url: 'https://wger.de/api/v2/exerciseinfo/' });
    await vi.advanceTimersByTimeAsync(8000);
    await pending;
    vi.useRealTimers();

    expect(response.statusCode).toBe(504);
    expect(response.headers.has('cache-control')).toBe(false);
  });

  it('passes upstream HTTP errors through by status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));

    await call({ url: 'https://wger.de/api/v2/exerciseinfo/' });

    expect(response.statusCode).toBe(503);
    expect(response.body).toEqual({ error: 'Wger API returned HTTP 503' });
  });

  it('allows the native app origin and blocks unknown origins', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));

    await call({ url: 'https://wger.de/api/v2/exerciseinfo/' }, { origin: 'capacitor://localhost' });
    expect(response.statusCode).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('capacitor://localhost');

    response = createTestResponse();
    await call({ url: 'https://wger.de/api/v2/exerciseinfo/' }, { origin: 'https://evil.example' });
    expect(response.statusCode).toBe(403);
    expect(response.body).toEqual({ error: 'Origin not allowed', code: 'ORIGIN_NOT_ALLOWED' });
  });

  it('rate limits one IP after 60 requests a minute', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));

    for (let i = 0; i < 60; i += 1) {
      response = createTestResponse();
      await call({ url: 'https://wger.de/api/v2/exerciseinfo/' });
      expect(response.statusCode).toBe(200);
    }

    response = createTestResponse();
    await call({ url: 'https://wger.de/api/v2/exerciseinfo/' });
    expect(response.statusCode).toBe(429);
    expect(response.headers.get('retry-after')).toBeDefined();
  });
});
