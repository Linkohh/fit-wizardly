import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseLibraryRecord } from '@/features/exercise-library/types';
import { resetMotionCatalogCacheForTests } from '../motionCatalog';
import { useExercise3D } from '../useExercise3D';
import { resetWebGLSupportCacheForTests } from '../webgl';

function makeExercise(overrides: Partial<ExerciseLibraryRecord> = {}): ExerciseLibraryRecord {
  return {
    id: 'wger:615',
    source: 'wger',
    sourceId: 615,
    sourceUuid: 'uuid-615',
    slug: 'squats-615',
    name: 'Squats',
    description: 'Barbell back squat.',
    category: { id: 'legs', name: 'Legs', slug: 'legs' },
    primaryMuscles: ['Quadriceps'],
    secondaryMuscles: ['Glutes'],
    equipment: ['Barbell'],
    imageUrl: null,
    imageUrls: [],
    licenseInfo: null,
    aliases: [],
    localizedContent: {},
    searchText: 'squats legs barbell',
    lastSyncedAt: null,
    ...overrides,
  };
}

describe('useExercise3D', () => {
  beforeEach(() => {
    resetMotionCatalogCacheForTests();
    resetWebGLSupportCacheForTests(true);
  });

  afterEach(() => {
    resetMotionCatalogCacheForTests();
    resetWebGLSupportCacheForTests(null);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('is unavailable and skips network calls when the feature flag is off', () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'false');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.com/3d');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const { result } = renderHook(() => useExercise3D(makeExercise()));

    expect(result.current.status).toBe('unavailable');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('is unavailable when the exercise is not in the curated mapping table', () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.com/3d');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const { result } = renderHook(() =>
      useExercise3D(makeExercise({ id: 'wger:999999', slug: 'unmapped-movement' }))
    );

    expect(result.current.status).toBe('unavailable');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('is unavailable when WebGL is not supported', () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.com/3d');
    resetWebGLSupportCacheForTests(false);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const { result } = renderHook(() => useExercise3D(makeExercise()));

    expect(result.current.status).toBe('unavailable');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('resolves to ready when enabled, mapped, WebGL-capable, and present in catalog.json', async () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.com/3d/');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: 'barbell-squat',
            name: 'Barbell Squat',
            muscles: [{ name: 'Quads', share: 1 }],
            mistakes: [{ id: 'knees', label: 'Knees cave in', region: 'knees' }],
            frames: 120,
            fps: 30,
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const { result } = renderHook(() => useExercise3D(makeExercise()));

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });

    if (result.current.status === 'ready') {
      expect(result.current.baseUrl).toBe('https://assets.example.com/3d');
      expect(result.current.motion.id).toBe('barbell-squat');
    }
  });

  it('falls back to unavailable when fetching catalog.json fails', async () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.com/3d');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));

    const { result } = renderHook(() => useExercise3D(makeExercise()));

    await waitFor(() => {
      expect(result.current.status).toBe('unavailable');
    });
  });
});
