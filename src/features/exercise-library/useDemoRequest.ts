import { useEffect, useState } from 'react';
import type { ZodType } from 'zod';
import { apiUrl } from '@/lib/apiBase';

// A cold selection can require two five-second searches and one media lookup.
const LOOKUP_TIMEOUT_MS = 5_000;
const NETWORK_MARGIN_MS = 2_000;

// Callers remount each request on a new selection or retry.
export function useDemoRequest<T>(params: Record<string, string>, schema: ZodType<T>) {
  const [result, setResult] = useState<T | null>();
  const lookups = 1 + Number(Boolean(params.q)) + Number(Boolean(params.selected));
  const timeoutMs = lookups * LOOKUP_TIMEOUT_MS + NETWORK_MARGIN_MS;
  const url = apiUrl(`/api/exercise-demo?${new URLSearchParams(params)}`);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setResult(null);
    }, timeoutMs);
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        const parsed = response.status === 200 ? schema.safeParse(await response.json()) : null;
        if (!controller.signal.aborted) setResult(parsed?.success ? parsed.data : null);
      } catch {
        if (!controller.signal.aborted) setResult(null);
      } finally {
        window.clearTimeout(timeout);
      }
    }
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [url, schema, timeoutMs]);
  return result;
}
