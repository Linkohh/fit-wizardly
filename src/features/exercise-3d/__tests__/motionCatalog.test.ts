import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  loadMotionCatalog,
  parseMotionCatalog,
  resetMotionCatalogCacheForTests,
} from '../motionCatalog';

const VALID_SQUAT = {
  id: 'barbell-squat',
  name: 'Barbell Squat',
  muscles: [
    { name: 'Quads', share: 1 },
    { name: 'Glutes', share: 0.9 },
  ],
  mistakes: [
    { id: 'knees', label: 'Knees cave in', region: 'knees' },
  ],
  frames: 120,
  fps: 30,
};

describe('parseMotionCatalog', () => {
  it('parses valid entries and drops malformed entries without throwing', () => {
    const result = parseMotionCatalog([
      VALID_SQUAT,
      { id: 'INVALID UPPERCASE', name: 'Bad ID', muscles: [], mistakes: [], frames: 60, fps: 30 },
      { id: 'bad-share', name: 'Bad Share', muscles: [{ name: 'Quads', share: 2 }], mistakes: [], frames: 60, fps: 30 },
      { id: 'bad-frames', name: 'Bad Frames', muscles: [], mistakes: [], frames: 0, fps: 30 },
      null,
      42,
    ]);

    expect(result.size).toBe(1);
    expect(result.get('barbell-squat')).toEqual(VALID_SQUAT);
  });

  it('returns an empty map for malformed top-level payloads', () => {
    expect(parseMotionCatalog(null).size).toBe(0);
    expect(parseMotionCatalog('not-json').size).toBe(0);
    expect(parseMotionCatalog({}).size).toBe(0);
    expect(parseMotionCatalog({ exercises: 'invalid' }).size).toBe(0);
  });

  it('accepts wrapped { exercises: [...] } payloads', () => {
    const result = parseMotionCatalog({ exercises: [VALID_SQUAT] });
    expect(result.get('barbell-squat')?.name).toBe('Barbell Squat');
  });
});

describe('loadMotionCatalog', () => {
  afterEach(() => {
    resetMotionCatalogCacheForTests();
    vi.restoreAllMocks();
  });

  it('caches successful catalog loads per base URL and evicts failures so retries work', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('Server error', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify([VALID_SQUAT]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    await expect(loadMotionCatalog('https://assets.example.com/3d/')).rejects.toThrow(/HTTP 503/);

    const firstOk = await loadMotionCatalog('https://assets.example.com/3d/');
    const secondOk = await loadMotionCatalog('https://assets.example.com/3d');

    expect(firstOk.get('barbell-squat')?.id).toBe('barbell-squat');
    expect(secondOk.get('barbell-squat')?.id).toBe('barbell-squat');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
