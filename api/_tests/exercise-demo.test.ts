import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createTestResponse } from '../_lib/testResponse';

const provider = vi.fn();
const id = 'wger:1551';
const data = {
  id: 'push-up',
  clip: { type: 'video/mp4', url: 'https://crossfitos.com/exercises/push-up/clip.mp4?k=test' },
  attribution: { license: 'CC-BY-SA-4.0', text: 'CrossFitOS' },
};
function reply(extra = {}, headers = {}) {
  return Response.json(
    { data: { ...data, media_expires_at: new Date(Date.now() + 120_000).toISOString(), ...extra } },
    { headers }
  );
}
async function request(exercise = id) {
  const { default: handler } = await import('../exercise-demo');
  const res = createTestResponse();
  await handler({ method: 'GET', query: { id: exercise } }, res);
  return res;
}
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('CROSSFITOS_API_KEY', 'test-only');
  vi.stubGlobal('fetch', provider.mockReset());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('accepts only mapped IDs and works without credentials', async () => {
  expect((await request('wger:203')).statusCode).toBe(400);
  vi.stubEnv('CROSSFITOS_API_KEY', '');
  expect((await request()).statusCode).toBe(204);
  expect(provider).not.toHaveBeenCalled();
});
it('coalesces requests, strips extra fields and refreshes before expiry', async () => {
  vi.useFakeTimers();
  provider.mockImplementation(() => reply({ privateValue: 'hidden' }));
  const [first, second] = await Promise.all([request(), request()]);
  expect(first.body).toMatchObject(data);
  expect(first.body).not.toHaveProperty('privateValue');
  expect(second.body).toEqual(first.body);
  await request();
  expect(provider).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(61_000);
  await request();
  expect(provider).toHaveBeenCalledTimes(2);
});
it.each([
  { id: 'squat' },
  { media_expires_at: '2020-01-01T00:00:00.000Z' },
  { clip: { type: 'video/mp4', url: 'https://example.org/wrong.mp4' } },
])('rejects unusable media %o', async (extra) => {
  provider.mockResolvedValue(reply(extra));
  expect((await request()).statusCode).toBe(204);
});
it('keeps the final 1000 requests in reserve', async () => {
  provider.mockResolvedValue(reply({}, { 'X-RateLimit-Remaining': '1000' }));
  await request();
  expect((await request('wger:73')).statusCode).toBe(204);
  expect(provider).toHaveBeenCalledTimes(1);
});
it('backs off on rate limits', async () => {
  provider.mockResolvedValue(new Response(null, { status: 429, headers: { 'Retry-After': '60' } }));
  await request();
  await request();
  expect(provider).toHaveBeenCalledTimes(1);
});
it('does not expose provider errors', async () => {
  provider.mockRejectedValue(new Error('test-only'));
  const res = await request();
  expect(res.statusCode).toBe(503);
  expect(JSON.stringify(res.body)).not.toContain('test-only');
});

it('only serves ordered, signed camera views for approved poses', async () => {
  const frames = ['left', 'start', 'right'].map((view) => ({
    url: 'https://crossfitos.com/exercises/plank/' + view + '.webp?k=test',
  }));
  provider.mockResolvedValueOnce(reply({ id: 'plank', motion: 'still', frames: frames.slice(1) }));
  expect((await request('wger:458')).statusCode).toBe(204);
  provider.mockResolvedValueOnce(reply({ id: 'plank', motion: 'still', frames }));
  const result = await request('wger:458');
  expect(result.body).toMatchObject({ id: 'plank', motion: 'still', frames });
  expect(result.body).not.toHaveProperty('clip');
  expect((await request('wger:182')).statusCode).toBe(400);
});

it('shares a single lookup across catalog variants of the same swing', async () => {
  const movement = {
    id: 'kettlebell-swing',
    clip: {
      type: 'video/mp4',
      url: 'https://crossfitos.com/exercises/kettlebell-swing/clip.mp4?k=test',
    },
  };
  provider.mockImplementation(() => reply(movement));
  const responses = await Promise.all(['wger:331', 'wger:9', 'wger:960'].map(request));
  for (const res of responses) expect(res.body).toMatchObject(movement);
  await request('wger:9');
  expect(provider).toHaveBeenCalledTimes(1);
});

it('reserves the weighted reverse lunge for the dumbbell entry', async () => {
  expect((await request('wger:999')).statusCode).toBe(400);
  expect(provider).not.toHaveBeenCalled();
  provider.mockImplementation(() =>
    reply({
      id: 'reverse-lunge',
      clip: {
        type: 'video/mp4',
        url: 'https://crossfitos.com/exercises/reverse-lunge/clip.mp4?k=test',
      },
    })
  );
  expect((await request('wger:1651')).body).toMatchObject({ id: 'reverse-lunge' });
});

async function findDemo(query: Record<string, string>) {
  const { default: handler } = await import('../exercise-demo');
  const res = createTestResponse();
  await handler({ method: 'GET', query }, res);
  return res;
}

it('reuses searches and only serves a selection from that search', async () => {
  const item = { id: 'push-up', name: 'Push-Up', motion: 'rep' };
  provider
    .mockResolvedValueOnce(Response.json({ data: [{ ...item, thumbnail: 'private' }] }))
    .mockResolvedValueOnce(reply());
  const query = { q: 'push up' };
  expect((await findDemo(query)).body).toEqual([item]);
  expect(provider.mock.calls[0][0]).toContain('q=push%20up');
  expect((await findDemo({ ...query, selected: 'plank' })).statusCode).toBe(400);
  expect((await findDemo({ ...query, selected: item.id })).body).toMatchObject(data);
  expect(provider).toHaveBeenCalledTimes(2);
});

it('rejects malformed and mixed requests before spending quota', async () => {
  for (const query of [{ q: 'x' }, { q: 'squat', selected: '../x' }, { q: 'squat', id }]) {
    expect((await findDemo(query)).statusCode).toBe(400);
  }
  expect(provider).not.toHaveBeenCalled();
});

it('distinguishes an empty search from a provider failure and observes backoff', async () => {
  provider
    .mockResolvedValueOnce(Response.json({ data: [] }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  expect((await findDemo({ q: 'unused' })).body).toEqual([]);
  expect((await findDemo({ q: 'squat' })).statusCode).toBe(204);
  expect((await request()).statusCode).toBe(204);
  expect(provider).toHaveBeenCalledTimes(2);
});

it('offers equipment-free search results only when the full name has no match', async () => {
  const item = { id: 'goblet-squat', name: 'Goblet Squat', motion: 'rep' };
  provider
    .mockResolvedValueOnce(Response.json({ data: [] }))
    .mockResolvedValueOnce(Response.json({ data: [item] }));
  const query = { q: 'Dumbbell Goblet Squat' };
  expect((await findDemo(query)).body).toEqual([item]);
  expect(provider.mock.calls[1][0]).toContain('q=Goblet%20Squat');
  await findDemo(query);
  expect(provider).toHaveBeenCalledTimes(2);
});
