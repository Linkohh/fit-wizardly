import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NormalizedExercise } from '@/lib/services/api/types';
import { LIVE_TOP_UP_DEBOUNCE_MS, useLiveTopUp } from '../useLiveTopUp';

const searchMock = vi.hoisted(() => vi.fn());
vi.mock('../searchCache', () => ({ cachedExerciseSearch: searchMock }));

const found = (...names: string[]): NormalizedExercise[] =>
  names.map((name) => ({ id: name, name, targetMuscles: [], equipment: [], source: 'wger' }));

describe('useLiveTopUp', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    searchMock.mockReset();
    searchMock.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const settle = () =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(LIVE_TOP_UP_DEBOUNCE_MS + 10);
    });

  it('waits for a pause in typing, then searches once for the final query', async () => {
    searchMock.mockResolvedValue(found('Cable Row'));
    const { result, rerender } = renderHook(({ query }) => useLiveTopUp(query, []), {
      initialProps: { query: 'cab' },
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(LIVE_TOP_UP_DEBOUNCE_MS - 100);
    });
    rerender({ query: 'cable' });
    rerender({ query: 'cable row' });
    expect(searchMock).not.toHaveBeenCalled();
    expect(result.current.isSearching).toBe(true);

    await settle();

    expect(searchMock).toHaveBeenCalledTimes(1);
    expect(searchMock).toHaveBeenCalledWith('cable row');
    expect(result.current.results.map((item) => item.name)).toEqual(['Cable Row']);
    expect(result.current.isSearching).toBe(false);
  });

  it.each([
    ['a query that is too short', 'ro', 0],
    ['an empty query', '', 0],
    ['a library that already has enough matches', 'row', 5],
  ])('does not search for %s', async (_label, query, localHits) => {
    const { result } = renderHook(() =>
      useLiveTopUp(
        query,
        Array.from({ length: localHits }, (_, index) => `Row ${index}`)
      )
    );

    await settle();

    expect(searchMock).not.toHaveBeenCalled();
    expect(result.current.results).toEqual([]);
    expect(result.current.isSearching).toBe(false);
  });

  it('leaves out names the library already shows, ignoring case and accents', async () => {
    searchMock.mockResolvedValue(found('Cable Row', 'Sentadilla Búlgara'));
    const { result } = renderHook(() => useLiveTopUp('cable', ['cable ROW', 'Sentadilla Bulgara']));

    await settle();

    expect(result.current.results).toEqual([]);
  });

  it('drops an answer for a query the user has already moved on from', async () => {
    let answerFirst: (value: NormalizedExercise[]) => void = () => undefined;
    searchMock.mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)));
    searchMock.mockResolvedValueOnce(found('New Result'));
    const { result, rerender } = renderHook(({ query }) => useLiveTopUp(query, []), {
      initialProps: { query: 'old query' },
    });

    await settle(); // first request is now in flight
    rerender({ query: 'new query' });
    await settle(); // second request answers
    await act(async () => {
      answerFirst(found('Old Result'));
    });

    expect(result.current.results.map((item) => item.name)).toEqual(['New Result']);
  });

  it('shows nothing once the query goes back below the minimum', async () => {
    searchMock.mockResolvedValue(found('Cable Row'));
    const { result, rerender } = renderHook(({ query }) => useLiveTopUp(query, []), {
      initialProps: { query: 'cable' },
    });
    await settle();
    expect(result.current.results).toHaveLength(1);

    rerender({ query: 'ca' });

    expect(result.current.results).toEqual([]);
  });
});
