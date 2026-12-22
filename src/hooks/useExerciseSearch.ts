import { useState, useCallback, useEffect, useRef } from 'react';
import type { NormalizedExercise } from '@/lib/services/api/types';
import { searchPrimary } from '@/lib/services/exerciseSearch';

interface UseExerciseSearchResult {
  data: NormalizedExercise[];
  isLoading: boolean;
  error: string | null;
  warning: string | null;
  currentQuery: string;
  hasEmptyResults: boolean;
  searchPrimary: (query: string) => Promise<void>;
  reset: () => void;
}

export function useExerciseSearch(): UseExerciseSearchResult {
  const [data, setData] = useState<NormalizedExercise[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasEmptyResults, setHasEmptyResults] = useState(false);
  const [currentQuery, setCurrentQuery] = useState('');
  // Each search takes a number. Only the newest number may touch state, so a slow
  // older search can never overwrite a newer one (or update after unmount/reset).
  const latestRequest = useRef(0);

  useEffect(
    () => () => {
      latestRequest.current += 1;
    },
    []
  );

  const handleSearchPrimary = useCallback(async (query: string) => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setError('Search term must not be empty');
      setWarning(null);
      return;
    }

    if (trimmedQuery.length < 2) {
      setError('Search term must be at least 2 characters');
      setWarning(null);
      return;
    }

    const requestId = ++latestRequest.current;
    const isCurrent = () => requestId === latestRequest.current;

    setIsLoading(true);
    setError(null);
    setWarning(null);
    setHasEmptyResults(false);
    setCurrentQuery(trimmedQuery);

    try {
      const result = await searchPrimary(trimmedQuery);
      if (!isCurrent()) return;

      setData(result.results);
      setHasEmptyResults(result.hasEmptyResults);
      setWarning(result.warning ?? null);
    } catch (err) {
      if (!isCurrent()) return;
      setError(err instanceof Error ? err.message : 'Failed to search exercises');
      setWarning(null);
      setData([]);
    } finally {
      if (isCurrent()) setIsLoading(false);
    }
  }, []);

  const handleReset = useCallback(() => {
    latestRequest.current += 1; // drop any search still in flight
    setData([]);
    setError(null);
    setWarning(null);
    setIsLoading(false);
    setHasEmptyResults(false);
    setCurrentQuery('');
  }, []);

  return {
    data,
    isLoading,
    error,
    warning,
    currentQuery,
    hasEmptyResults,
    searchPrimary: handleSearchPrimary,
    reset: handleReset,
  };
}
