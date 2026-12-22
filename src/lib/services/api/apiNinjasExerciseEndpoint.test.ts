import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleApiNinjasExerciseSearchRequest } from './apiNinjasExerciseEndpoint';

function createResponse() {
  return {
    statusCode: 0,
    headers: {} as Record<string, string>,
    body: undefined as unknown,
    setHeader(key: string, value: string) {
      this.headers[key] = value;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(value: unknown) {
      this.body = value;
      return this;
    },
    end() {
      return this;
    },
  };
}

const fetchMock = vi.fn<typeof fetch>();

async function request(
  query: Record<string, string | string[] | undefined> = { name: 'press' },
  method = 'GET'
) {
  const res = createResponse();
  await handleApiNinjasExerciseSearchRequest({ method, query }, res);
  return res;
}

describe('API Ninjas exercise endpoint', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('API_NINJAS_API_KEY', ' test-only ');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each([
    {},
    { name: '  ' },
    { name: 'a'.repeat(201) },
    { name: ['one', 'two'] },
    { name: 'press', type: 'x'.repeat(201) },
  ])('rejects invalid parameters before fetching %j', async (query) => {
    expect((await request(query)).statusCode).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns normalized results and sends only supported filters to the vendor', async () => {
    fetchMock.mockResolvedValue(Response.json([{ name: 'Dumbbell Bench Press' }]));
    const res = await request({
      name: 'bench press',
      type: 'strength',
      muscle: 'chest',
      difficulty: 'beginner',
      equipments: 'dumbbell',
      apiKey: 'ignored',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.api-ninjas.com/v1/exercises?name=bench+press&type=strength&muscle=chest&difficulty=beginner&equipments=dumbbell',
      expect.objectContaining({
        headers: expect.objectContaining({ 'X-Api-Key': 'test-only' }),
        redirect: 'error',
      })
    );
    expect(res.statusCode).toBe(200);
    expect(res.headers['Cache-Control']).toBe('private, no-store');
    expect(res.body).toEqual({
      results: [
        expect.objectContaining({ id: 'api-ninjas:dumbbell-bench-press', source: 'api-ninjas' }),
      ],
    });
  });

  it('distinguishes a disabled provider from a valid empty response', async () => {
    vi.stubEnv('API_NINJAS_API_KEY', '  ');
    vi.stubEnv('VITE_API_NINJAS_API_KEY', 'ignored');
    const res = await request();
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ enabled: false, results: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows the maximum length and reports a confirmed miss', async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    const res = await request({ name: 'a'.repeat(200) });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ results: [] });
  });

  it.each([
    Response.json({ error: 'secret' }, { status: 429 }),
    Response.json({}),
    Response.json([{}]),
    new Response('bad json'),
  ])('sanitizes vendor and malformed response errors', async (response) => {
    fetchMock.mockResolvedValue(response);
    const res = await request();
    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({ error: 'Exercise search unavailable' });
  });

  it('handles timeouts separately without returning vendor details', async () => {
    fetchMock.mockRejectedValue(new DOMException('internal details', 'TimeoutError'));
    const res = await request();
    expect(res.statusCode).toBe(504);
    expect(res.body).toEqual({ error: 'Exercise search timed out' });
  });

  it('handles OPTIONS without calling upstream', async () => {
    expect((await request({}, 'OPTIONS')).statusCode).toBe(204);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
