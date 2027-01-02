import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestResponse } from '../api/_lib/testResponse';
import { createDevApiRouter } from './devApi';

const HOST = 'localhost:8080';
const SEARCH = '/api/exercise-search-ninjas';
const CATALOG = '/api/proxy-wger';
const QUOTE = '/api/motivation-quote';
const FILES_3D = '/api/exercise-3d';
const CLIP = 'v2-f28f0b3/clips/squat-female.bin';

describe('Vite API routing', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    vi.stubEnv('API_NINJAS_API_KEY', '');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each([SEARCH, QUOTE, CATALOG])('guards %s before any upstream work', async (url) => {
    const route = createDevApiRouter({}, 'http');
    const res = createTestResponse();
    await route({ url, headers: { host: HOST, origin: 'https://unknown.example' } }, res);
    expect(res.statusCode).toBe(403);
    expect(res.headers.has('access-control-allow-origin')).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([HOST, '127.0.0.1:5173', '[::1]:8080', '192.168.0.7:8080'])(
    'allows a same-origin request on %s and keeps wildcard CORS disabled',
    async (host) => {
      const route = createDevApiRouter({}, 'http');
      const res = createTestResponse();
      const origin = `http://${host}`;
      await route({ url: SEARCH, method: 'GET', headers: { host, origin } }, res);
      expect(res.statusCode).toBe(400);
      expect(res.headers.get('access-control-allow-origin')).toBe(origin);
    }
  );

  it('does not treat an arbitrary Host header as a trusted origin', async () => {
    const route = createDevApiRouter({}, 'http');
    const res = createTestResponse();
    await route({ url: SEARCH, headers: { host: 'unknown.example' } }, res);
    expect(res.statusCode).toBe(403);
    expect(res.headers.has('access-control-allow-origin')).toBe(false);
  });

  it.each(['capacitor://localhost', 'https://localhost', 'http://localhost:3000'])(
    'handles preflight for a native or configured origin %s',
    async (origin) => {
      const route = createDevApiRouter({ ALLOWED_ORIGINS: 'http://localhost:3000' }, 'http');
      const res = createTestResponse();
      await route({ url: QUOTE, method: 'OPTIONS', headers: { host: HOST, origin } }, res);
      expect(res.statusCode).toBe(204);
      expect(res.headers.get('access-control-allow-origin')).toBe(origin);
      expect(fetch).not.toHaveBeenCalled();
    }
  );

  it('keeps the production method check and rejects duplicate query values', async () => {
    const route = createDevApiRouter({}, 'http');
    const page = encodeURIComponent('https://wger.de/api/v2/exerciseinfo/?limit=100');
    const headers = { host: HOST };
    const res = createTestResponse();
    await route({ url: CATALOG, method: 'POST', headers }, res);
    expect(res.statusCode).toBe(405);
    const repeated = createTestResponse();
    await route({ url: `${CATALOG}?url=${page}&url=${page}`, headers }, repeated);
    expect(repeated.statusCode).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('limits by socket IP per route and ignores untrusted forwarding headers', async () => {
    const route = createDevApiRouter({}, 'http');
    const socket = { remoteAddress: '127.0.0.1' };
    for (let index = 0; index < 60; index++) {
      const headers = { host: HOST, 'x-real-ip': `10.0.0.${index}` };
      await route({ url: SEARCH, headers, socket }, createTestResponse());
    }
    const headers = { host: HOST };
    const limited = createTestResponse();
    await route({ url: SEARCH, headers, socket }, limited);
    expect(limited.statusCode).toBe(429);
    const catalog = createTestResponse();
    await route({ url: CATALOG, headers, socket }, catalog);
    expect(catalog.statusCode).toBe(400);
  });

  it('serves a 3D file from its clean path as binary', async () => {
    const bytes = new Uint8Array([84, 84, 70, 49]);
    vi.mocked(fetch).mockResolvedValue(new Response(bytes));
    const route = createDevApiRouter({}, 'http');
    const res = createTestResponse();

    expect(await route({ url: `${FILES_3D}/${CLIP}`, headers: { host: HOST } }, res)).toBe(true);

    expect(vi.mocked(fetch).mock.calls[0][0]).toBe(`https://fitwizard-3d-assets.pages.dev/${CLIP}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(bytes);
  });

  it.each([`${FILES_3D}/${CLIP}?path=${CLIP}`, `${FILES_3D}/%E0%A4%A`, `${FILES_3D}/`])(
    'rejects the 3D request %s before any upstream work',
    async (url) => {
      const route = createDevApiRouter({}, 'http');
      const res = createTestResponse();
      await route({ url, headers: { host: HOST } }, res);
      expect(res.statusCode).toBe(400);
      expect(fetch).not.toHaveBeenCalled();
    }
  );

  it('passes unrelated paths through to Vite', async () => {
    const route = createDevApiRouter({}, 'http');
    expect(await route({ url: `${SEARCH}-extra` }, createTestResponse())).toBe(false);
    expect(await route({ url: `${FILES_3D}-extra` }, createTestResponse())).toBe(false);
  });
});
