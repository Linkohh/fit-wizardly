import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NormalizedExercise } from '@/lib/services/api/types';
import { useExerciseSearch } from './useExerciseSearch';

const searchPrimaryMock = vi.hoisted(() => vi.fn());
vi.mock('@/lib/services/exerciseSearch', () => ({ searchPrimary: searchPrimaryMock }));

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const exercise = (name: string): NormalizedExercise => ({
  id: name,
  name,
  targetMuscles: [],
  equipment: [],
  source: 'catalog',
});
const answer = (...names: string[]) => ({
  results: names.map(exercise),
  hasEmptyResults: names.length === 0,
  isFromFallback: false,
  source: 'catalog' as const,
});

describe('useExerciseSearch', () => {
  beforeEach(() => {
    searchPrimaryMock.mockReset();
  });

  it('keeps the newest search when an older one finishes last', async () => {
    const slow = deferred<ReturnType<typeof answer>>();
    const fast = deferred<ReturnType<typeof answer>>();
    searchPrimaryMock.mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise);
    const { result } = renderHook(() => useExerciseSearch());

    let first!: Promise<void>;
    let second!: Promise<void>;
    act(() => {
      first = result.current.searchPrimary('be');
      second = result.current.searchPrimary('bench');
    });
    await act(async () => {
      fast.resolve(answer('Bench Press'));
      await second;
    });
    await act(async () => {
      slow.resolve(answer('Old Result'));
      await first;
    });

    expect(result.current.data.map((item) => item.name)).toEqual(['Bench Press']);
    expect(result.current.currentQuery).toBe('bench');
    expect(result.current.isLoading).toBe(false);
  });

  it('ignores an older search that fails after a newer one succeeded', async () => {
    const slow = deferred<ReturnType<typeof answer>>();
    searchPrimaryMock.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(answer('Bench Press'));
    const { result } = renderHook(() => useExerciseSearch());

    let first!: Promise<void>;
    act(() => {
      first = result.current.searchPrimary('be');
    });
    await act(async () => {
      await result.current.searchPrimary('bench');
    });
    await act(async () => {
      slow.reject(new Error('late failure'));
      await first;
    });

    expect(result.current.error).toBeNull();
    expect(result.current.data.map((item) => item.name)).toEqual(['Bench Press']);
  });

  it('drops a search that finishes after reset', async () => {
    const pending = deferred<ReturnType<typeof answer>>();
    searchPrimaryMock.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useExerciseSearch());

    let search!: Promise<void>;
    act(() => {
      search = result.current.searchPrimary('bench');
    });
    act(() => result.current.reset());
    await act(async () => {
      pending.resolve(answer('Bench Press'));
      await search;
    });

    expect(result.current.data).toEqual([]);
    expect(result.current.currentQuery).toBe('');
    expect(result.current.isLoading).toBe(false);
  });

  it('still validates the query length', async () => {
    const { result } = renderHook(() => useExerciseSearch());

    await act(async () => {
      await result.current.searchPrimary('a');
    });

    expect(result.current.error).toMatch(/at least 2 characters/i);
    expect(searchPrimaryMock).not.toHaveBeenCalled();
  });
});
