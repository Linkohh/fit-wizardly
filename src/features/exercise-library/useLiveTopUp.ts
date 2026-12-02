import { useEffect, useMemo, useState } from 'react';
import type { NormalizedExercise } from '@/lib/services/api/types';
import { normalizeSearchText } from './recordSearch';
import { cachedExerciseSearch } from './searchCache';

/** Wait for a pause in typing before asking the network. */
export const LIVE_TOP_UP_DEBOUNCE_MS = 400;
export const LIVE_TOP_UP_MIN_QUERY_LENGTH = 3;
/** With this many local matches the built-in library is enough; no network request. */
export const LIVE_TOP_UP_LOCAL_HITS = 5;

interface LiveTopUpState {
  query: string;
  results: NormalizedExercise[];
}

/**
 * Quiet "also found online" results for the library search box.
 *
 * Runs only when the query is long enough and the built-in library found fewer
 * than a handful of matches. It waits for a pause in typing, never blocks the
 * list, and ignores answers for queries the user has already moved on from.
 * Names the library already shows are left out.
 */
export function useLiveTopUp(query: string, localNames: readonly string[], localHitCount: number) {
  const trimmed = query.trim();
  const enabled =
    trimmed.length >= LIVE_TOP_UP_MIN_QUERY_LENGTH && localHitCount < LIVE_TOP_UP_LOCAL_HITS;
  const [state, setState] = useState<LiveTopUpState>({ query: '', results: [] });

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      void cachedExerciseSearch(trimmed).then((results) => {
        if (!cancelled) setState({ query: trimmed, results });
      });
    }, LIVE_TOP_UP_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, trimmed]);

  const results = useMemo(() => {
    if (!enabled || state.query !== trimmed) return [];
    const known = new Set(localNames.map(normalizeSearchText));
    return state.results.filter((exercise) => !known.has(normalizeSearchText(exercise.name)));
  }, [enabled, state, trimmed, localNames]);

  return {
    results,
    /** True from the moment a request is due until its answer arrives. */
    isSearching: enabled && state.query !== trimmed,
  };
}
