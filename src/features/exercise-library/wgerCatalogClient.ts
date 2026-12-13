import { apiUrl } from '@/lib/apiBase';
import {
  isWgerCatalogUrl,
  WGER_API_URL,
  WGER_MAX_PAGES,
  WGER_PAGE_SIZE,
} from '@/lib/services/api/wgerCatalog';
import { mapWithConcurrency } from './syncHelpers';
import type { WgerExerciseInfoPage } from './types';

/** Pages fetched at the same time after the first. Kind to wger and to our function limits. */
const PAGE_CONCURRENCY = 3;
const PAGE_RETRY_DELAY_MS = 500;
const REQUEST_TIMEOUT_MS = 12000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeNextPageUrl(nextUrl: string | null, currentUrl: string) {
  if (!nextUrl) {
    return '';
  }

  let parsed: URL;
  try {
    parsed = new URL(nextUrl, currentUrl);
  } catch {
    throw new Error('Invalid wger pagination URL');
  }

  if (!isWgerCatalogUrl(parsed)) {
    throw new Error(`Rejected wger pagination URL from untrusted origin: ${parsed.origin}`);
  }

  return parsed.toString();
}

async function fetchWithTimeout(url: string) {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  // Web and native both go through our proxy (DEBT-054). On native, apiUrl()
  // points it at the deployed origin, since native has no /api of its own.
  const fetchUrl = apiUrl(`/api/proxy-wger?url=${encodeURIComponent(url)}`);

  try {
    const response = await fetch(fetchUrl, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return (await response.json()) as WgerExerciseInfoPage;
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

function assertPageShape(page: unknown): WgerExerciseInfoPage {
  if (
    !isRecord(page) ||
    !Array.isArray(page.results) ||
    typeof page.count !== 'number' ||
    !Number.isSafeInteger(page.count) ||
    page.count < 0 ||
    page.results.length > page.count ||
    (page.next !== null && typeof page.next !== 'string')
  ) {
    throw new Error('Unexpected wger response shape');
  }
  if (page.count > WGER_MAX_PAGES * WGER_PAGE_SIZE) {
    throw new Error('wger pagination did not complete before the page limit');
  }
  return page as unknown as WgerExerciseInfoPage;
}

/** One retry for a page that failed: a single network blip should not sink the whole sync. */
async function fetchPageWithRetry(url: string) {
  try {
    return assertPageShape(await fetchWithTimeout(url));
  } catch {
    await new Promise((resolve) => globalThis.setTimeout(resolve, PAGE_RETRY_DELAY_MS));
    return assertPageShape(await fetchWithTimeout(url));
  }
}

function getPageOffsets(firstPage: WgerExerciseInfoPage, firstUrl: string) {
  const nextUrl = normalizeNextPageUrl(firstPage.next, firstUrl);
  if (!nextUrl) return [];

  // wger may cap the requested page size. Check its effective page count before allocation.
  const offset = Number(new URL(nextUrl).searchParams.get('offset'));
  const step = Number.isSafeInteger(offset) && offset > 0 ? offset : WGER_PAGE_SIZE;
  const pageCount = Math.ceil(firstPage.count / step);
  if (pageCount > WGER_MAX_PAGES) {
    throw new Error('wger pagination did not complete before the page limit');
  }
  return Array.from({ length: pageCount - 1 }, (_, index) => (index + 1) * step);
}

/** Fetch bounded batches in order. Never replace a good catalog with a partial or shifting one. */
export async function fetchAllWgerExercises() {
  const firstUrl = `${WGER_API_URL}?limit=${WGER_PAGE_SIZE}`;
  const firstPage = assertPageShape(await fetchWithTimeout(firstUrl));
  const offsets = getPageOffsets(firstPage, firstUrl);
  const otherPages = await mapWithConcurrency(offsets, PAGE_CONCURRENCY, (offset) =>
    fetchPageWithRetry(`${WGER_API_URL}?limit=${WGER_PAGE_SIZE}&offset=${offset}`)
  );

  const results = [firstPage, ...otherPages].flatMap((page) => page.results);
  if (results.length < firstPage.count) {
    throw new Error('wger pagination completed with fewer records than expected');
  }
  const changedCount = otherPages.some((page) => page.count !== firstPage.count);
  if (results.length !== firstPage.count || changedCount) {
    throw new Error('wger catalog count changed during pagination');
  }
  const ids = results.map((record) => record?.id);
  if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0) || new Set(ids).size !== ids.length) {
    throw new Error('wger catalog contains invalid or duplicate exercise IDs');
  }

  return results;
}
