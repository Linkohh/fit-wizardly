import { fetchApiNinjasJson, type ApiNinjasOptions } from '../services/api/apiNinjas.server.js';
import { isRelevantMotivationQuote } from './motivationQuoteRelevance.js';
import type { RemoteMotivationQuote } from './motivationQuoteTypes.js';

const DEFAULT_TIMEOUT_MS = 3500;
const MAX_QUOTE_LENGTH = 500;

export const API_NINJAS_MOTIVATION_CATEGORIES = [
  'inspirational',
  'success',
  'courage',
  'leadership',
  'wisdom',
] as const;

type ApiNinjasQuoteRecord = {
  quote?: unknown;
  author?: unknown;
  categories?: unknown;
};

export function selectApiNinjasMotivationCategory(now = new Date()) {
  const dayBucket = Math.floor(now.getTime() / 86_400_000);
  return API_NINJAS_MOTIVATION_CATEGORIES[dayBucket % API_NINJAS_MOTIVATION_CATEGORIES.length];
}

function normalizeOptionalString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function normalizeCategories(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter(
      (category): category is string => typeof category === 'string' && Boolean(category.trim())
    )
    .map((category) => category.trim());
}

function getFirstQuoteRecord(payload: unknown): ApiNinjasQuoteRecord | null {
  if (Array.isArray(payload)) {
    return typeof payload[0] === 'object' && payload[0] !== null
      ? (payload[0] as ApiNinjasQuoteRecord)
      : null;
  }

  return typeof payload === 'object' && payload !== null ? (payload as ApiNinjasQuoteRecord) : null;
}

export function parseApiNinjasMotivationQuote(payload: unknown): RemoteMotivationQuote | null {
  const record = getFirstQuoteRecord(payload);
  const text = normalizeOptionalString(record?.quote);

  if (!text || text.length > MAX_QUOTE_LENGTH || !isRelevantMotivationQuote(text)) {
    return null;
  }

  return {
    text,
    author: normalizeOptionalString(record?.author),
    categories: normalizeCategories(record?.categories),
    source: 'api-ninjas',
  };
}

export async function fetchApiNinjasMotivationQuote({
  apiKey,
  fetcher,
  now = new Date(),
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: ApiNinjasOptions & { now?: Date } = {}): Promise<RemoteMotivationQuote | null> {
  const category = selectApiNinjasMotivationCategory(now);
  try {
    const payload = await fetchApiNinjasJson({
      endpoint: 'v2/randomquotes',
      params: new URLSearchParams({ categories: category }),
      apiKey,
      fetcher,
      timeoutMs,
    });
    return parseApiNinjasMotivationQuote(payload);
  } catch {
    // The quote client displays its bundled daily quote on provider failure.
    return null;
  }
}
