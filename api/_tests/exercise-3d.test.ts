import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../exercise-3d';
import { createTestResponse, uniqueIp, type TestResponse } from '../_lib/testResponse';

const VERSION = 'v2-f28f0b3';
const CLIP = `${VERSION}/clips/90-90-hip-switch-female.bin`;
const BYTES = new Uint8Array([84, 84, 70, 49, 0, 255]);

let response: TestResponse;
let ip: string;
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

function call(path: string | string[] | undefined, headers: Record<string, string> = {}, method = 'GET') {
  return handler({ method, query: { path }, headers: { 'x-real-ip': ip, ...headers } }, response);
}

describe('/api/exercise-3d', () => {
  beforeEach(() => {
    response = createTestResponse();
    ip = uniqueIp();
    fetchMock = vi.fn<typeof fetch>(async () => new Response(BYTES));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('EXERCISE_3D_UPSTREAM_URL', '');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('returns the clip bytes with immutable caching', async () => {
    await call(CLIP);

    expect(fetchMock.mock.calls[0][0]).toBe(`https://fitwizard-3d-assets.pages.dev/${CLIP}`);
    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual(BYTES);
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=31536000, s-maxage=31536000, immutable'
    );
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('sends nothing about the user upstream', async () => {
    await call(CLIP, {
      'x-forwarded-for': ip,
      'user-agent': 'SecretPhone/1.0',
      cookie: 'session=secret',
      referer: 'https://fitwizard.app/workout',
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(init?.headers).toEqual({ Accept: 'application/octet-stream' });
    expect(init?.redirect).toBe('error');
    expect(`${String(url)}${JSON.stringify(init)}`).not.toMatch(/secret|referer|forwarded/i);
    expect(`${String(url)}${JSON.stringify(init)}`).not.toContain(ip);
  });

  it.each([
    [`${VERSION}/clips/squat-male.bin`, 'application/octet-stream'],
    [`${VERSION}/rigs/female.json`, 'application/json; charset=utf-8'],
    [`${VERSION}/equipment/barbell.bin`, 'application/octet-stream'],
    // A real file name with a capital: the kettlebell swing guides need it.
    [`${VERSION}/equipment/swing-bell-R.json`, 'application/json; charset=utf-8'],
    [`${VERSION}/skins/female.jpg`, 'image/jpeg'],
    [`${VERSION}/manifest.json`, 'application/json; charset=utf-8'],
  ])('serves %s as %s', async (path, contentType) => {
    await call(path);
    expect(response.statusCode).toBe(200);
    expect(response.headers.get('content-type')).toBe(contentType);
  });

  it('answers HEAD without a body', async () => {
    await call(CLIP, {}, 'HEAD');
    expect(fetchMock.mock.calls[0][1]?.method).toBe('HEAD');
    expect(response.statusCode).toBe(200);
    expect(response.ended).toBe(true);
    expect(response.body).toBeUndefined();
  });

  it.each<[string, string | string[] | undefined]>([
    ['a missing path', undefined],
    ['an empty path', ''],
    ['a repeated path', [CLIP, CLIP]],
    ['path traversal', `${VERSION}/clips/../../secret.bin`],
    ['an encoded character', `${VERSION}/clips/%2e%2e.bin`],
    ['a full URL', 'https://evil.example/clip.bin'],
    ['a protocol-relative URL', `//evil.example/${CLIP}`],
    ['a query string', `${CLIP}?a=1`],
    ['a fragment', `${CLIP}#a`],
    ['a trailing newline', `${CLIP}\n`],
    ['another file type', `${VERSION}/clips/squat.html`],
    ['an unknown folder', `${VERSION}/other/squat.bin`],
    ['no version', 'clips/squat-female.bin'],
  ])('rejects %s with a 400 and never fetches', async (_label, path) => {
    await call(path);
    expect(response.statusCode).toBe(400);
    expect(response.body).toEqual({ error: 'Invalid 3D asset path', code: 'INVALID_ASSET_PATH' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows the native app origins and blocks unknown ones', async () => {
    for (const origin of ['capacitor://localhost', 'https://localhost']) {
      response = createTestResponse();
      await call(CLIP, { origin });
      expect(response.statusCode).toBe(200);
      expect(response.headers.get('access-control-allow-origin')).toBe(origin);
    }

    fetchMock.mockClear();
    response = createTestResponse();
    await call(CLIP, { origin: 'https://evil.example' });
    expect(response.statusCode).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['a missing file', () => new Response(null, { status: 404 }), 404, 'ASSET_NOT_FOUND'],
    ['an upstream failure', () => new Response(null, { status: 503 }), 502, 'UPSTREAM_ERROR'],
    [
      'an HTML page in place of the file',
      () => new Response('<html>', { headers: { 'content-type': 'text/html; charset=utf-8' } }),
      502,
      'UPSTREAM_ERROR',
    ],
    [
      'a declared size over the cap',
      () => new Response(BYTES, { headers: { 'content-length': String(5 * 1024 * 1024) } }),
      502,
      'ASSET_TOO_LARGE',
    ],
    [
      'an actual size over the cap',
      () => new Response(new Uint8Array(4 * 1024 * 1024 + 1)),
      502,
      'ASSET_TOO_LARGE',
    ],
  ])('answers %s without caching it', async (_label, upstream, status, code) => {
    fetchMock.mockImplementation(async () => upstream());
    await call(CLIP);
    expect(response.statusCode).toBe(status);
    expect(response.body).toMatchObject({ code });
    expect(response.headers.has('cache-control')).toBe(false);
  });

  it('hides the reason when the upstream fetch throws', async () => {
    fetchMock.mockRejectedValue(new Error('redirect to http://10.0.0.1/secret'));
    await call(CLIP);
    expect(response.statusCode).toBe(502);
    expect(JSON.stringify(response.body)).not.toContain('secret');
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain('secret');
  });

  it('answers 504 when the upstream does not respond in time', async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
          );
        })
    );

    const pending = call(CLIP);
    await vi.advanceTimersByTimeAsync(8_000);
    await pending;

    expect(response.statusCode).toBe(504);
    expect(response.headers.has('cache-control')).toBe(false);
  });

  it('allows a loopback upstream for local work, but no other plain-http host', async () => {
    vi.stubEnv('EXERCISE_3D_UPSTREAM_URL', 'http://localhost:8090');
    await call(CLIP);
    expect(fetchMock.mock.calls[0][0]).toBe(`http://localhost:8090/${CLIP}`);

    fetchMock.mockClear();
    response = createTestResponse();
    vi.stubEnv('EXERCISE_3D_UPSTREAM_URL', 'http://assets.example.com');
    await call(CLIP);
    expect(response.statusCode).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rate limits one client after 180 requests a minute', async () => {
    for (let index = 0; index < 180; index += 1) {
      response = createTestResponse();
      await call(CLIP);
      expect(response.statusCode).toBe(200);
    }
    response = createTestResponse();
    await call(CLIP);
    expect(response.statusCode).toBe(429);
  });
});
