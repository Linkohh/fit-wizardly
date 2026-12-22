import type { ExerciseLibraryRecord } from './types';

/**
 * Ranked search over exercise library records.
 *
 * The index is built once per catalog (see getRecordSearchIndex), so a keystroke
 * only scores precomputed strings instead of rebuilding and re-normalizing text
 * for every record.
 *
 * Ranking, best first:
 *   exact name 100 > name starts with the query 80 > query starts a word in the
 *   name 60 > exact alias 55 > alias starts with 50 > per-word matches (name
 *   word 50/45, alias word 40/35, other field word 35/30, substring 25/20).
 * Several words must ALL match. If fewer than FUZZY_BELOW strict matches exist,
 * a typo pass adds near matches (always ranked below every strict match).
 */

const DEFAULT_LIMIT = 20;
/** Run the typo pass only when strict matching found fewer results than this. */
const FUZZY_BELOW = 5;
const MIN_FUZZY_TOKEN_LENGTH = 4;
const FUZZY_SCORE_BASE = 12;

interface IndexEntry {
  record: ExerciseLibraryRecord;
  order: number;
  name: string;
  nameTokens: string[];
  aliases: string[];
  aliasTokens: string[];
  fieldText: string;
  fieldTokens: string[];
}

export interface RecordSearchIndex {
  records: readonly ExerciseLibraryRecord[];
  entries: IndexEntry[];
}

export interface RecordSearchOptions {
  limit?: number;
  /**
   * Added to a match's score. Keep it under 10 so it only reorders results
   * inside the same relevance tier (for example favorites first).
   */
  boost?: (record: ExerciseLibraryRecord) => number;
}

/** Lowercase, strip accents, keep letters and digits, collapse everything else to single spaces. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function tokenize(normalized: string): string[] {
  return normalized === '' ? [] : normalized.split(' ');
}

function buildEntry(record: ExerciseLibraryRecord, order: number): IndexEntry {
  const localized = Object.values(record.localizedContent ?? {});
  const aliasSources = [
    ...(record.aliases ?? []),
    ...localized.map((entry) => entry?.name ?? ''),
    ...localized.flatMap((entry) => entry?.aliases ?? []),
  ];
  const aliases = Array.from(
    new Set(aliasSources.map(normalizeSearchText).filter((alias) => alias !== ''))
  );
  const name = normalizeSearchText(record.name);
  const fieldText = normalizeSearchText(
    [
      record.searchText,
      record.category?.name ?? '',
      ...(record.primaryMuscles ?? []),
      ...(record.secondaryMuscles ?? []),
      ...(record.equipment ?? []),
    ].join(' ')
  );

  return {
    record,
    order,
    name,
    nameTokens: tokenize(name),
    aliases,
    aliasTokens: tokenize(aliases.join(' ')),
    fieldText,
    fieldTokens: Array.from(new Set(tokenize(fieldText))),
  };
}

export function createRecordSearchIndex(records: readonly ExerciseLibraryRecord[]): RecordSearchIndex {
  return { records, entries: records.map(buildEntry) };
}

const indexCache = new WeakMap<readonly ExerciseLibraryRecord[], RecordSearchIndex>();

/** Memoized per records array: it only rebuilds when the catalog itself is replaced. */
export function getRecordSearchIndex(records: readonly ExerciseLibraryRecord[]): RecordSearchIndex {
  let index = indexCache.get(records);
  if (!index) {
    index = createRecordSearchIndex(records);
    indexCache.set(records, index);
  }
  return index;
}

/** Score of the whole query against name and aliases, or 0. */
function scoreWholeQuery(entry: IndexEntry, query: string): number {
  if (entry.name === query) return 100;
  if (entry.name.startsWith(query)) return 80;
  if (` ${entry.name}`.includes(` ${query}`)) return 60;
  if (entry.aliases.some((alias) => alias === query)) return 55;
  if (entry.aliases.some((alias) => alias.startsWith(query))) return 50;
  return 0;
}

function bestTokenScore(tokens: string[], token: string, exact: number, prefix: number): number {
  let best = 0;
  for (const candidate of tokens) {
    if (candidate === token) return exact;
    if (candidate.startsWith(token)) best = prefix;
  }
  return best;
}

/** Score of one query word, or 0 when the word matches nothing. */
function scoreToken(entry: IndexEntry, token: string): number {
  const inName = bestTokenScore(entry.nameTokens, token, 50, 45);
  if (inName > 0) return inName;
  const inAlias = bestTokenScore(entry.aliasTokens, token, 40, 35);
  if (inAlias > 0) return inAlias;
  const inFields = bestTokenScore(entry.fieldTokens, token, 35, 30);
  if (inFields > 0) return inFields;
  if (entry.name.includes(token)) return 25;
  if (entry.fieldText.includes(token)) return 20;
  return 0;
}

function scoreStrict(entry: IndexEntry, query: string, queryTokens: string[]): number {
  const whole = scoreWholeQuery(entry, query);
  if (whole > 0) return whole;

  let total = 0;
  for (const token of queryTokens) {
    const score = scoreToken(entry, token);
    if (score === 0) return 0; // every word must match
    total += score;
  }

  const average = total / queryTokens.length;
  const allInName = queryTokens.length > 1 && queryTokens.every((token) => entry.nameTokens.includes(token));
  return Math.round(average) + (allInName ? 10 : 0);
}

/**
 * Edit distance with transpositions ("benhc" to "bench" is 1), giving up early
 * once it is certain to exceed maxDistance. Returns maxDistance + 1 in that case.
 */
export function editDistance(a: string, b: string, maxDistance: number): number {
  if (Math.abs(a.length - b.length) > maxDistance) return maxDistance + 1;

  const rows = a.length + 1;
  const cols = b.length + 1;
  let previousPrevious: number[] = [];
  let previous = Array.from({ length: cols }, (_, j) => j);

  for (let i = 1; i < rows; i += 1) {
    const current = [i];
    let rowMinimum = i;
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, previousPrevious[j - 2] + 1);
      }
      current[j] = value;
      if (value < rowMinimum) rowMinimum = value;
    }
    if (rowMinimum > maxDistance) return maxDistance + 1;
    previousPrevious = previous;
    previous = current;
  }

  return previous[cols - 1];
}

function allowedTypos(token: string): number {
  if (token.length < MIN_FUZZY_TOKEN_LENGTH) return 0;
  return token.length <= 6 ? 1 : 2;
}

/**
 * Smallest typo distance from `token` to any word. Each word is compared whole
 * (catches a missing letter: "bnch" to "bench") and by its same-length start
 * (catches a typo in a half-typed word: "bnec" to "benc|h").
 */
function closestWordDistance(words: string[], token: string, maxDistance: number): number {
  let best = maxDistance + 1;
  for (const word of words) {
    let distance = editDistance(token, word, maxDistance);
    if (word.length > token.length) {
      distance = Math.min(distance, editDistance(token, word.slice(0, token.length), maxDistance));
    }
    if (distance < best) best = distance;
  }
  return best;
}

/** Typo-tolerant score (always below any strict match), or 0. */
function scoreFuzzy(entry: IndexEntry, queryTokens: string[]): number {
  let worst = 0;
  for (const token of queryTokens) {
    if (scoreToken(entry, token) > 0) continue; // this word already matches exactly
    const maxDistance = allowedTypos(token);
    if (maxDistance === 0) return 0;

    const distance = Math.min(
      closestWordDistance(entry.nameTokens, token, maxDistance),
      closestWordDistance(entry.aliasTokens, token, maxDistance)
    );
    if (distance > maxDistance) return 0;
    if (distance > worst) worst = distance;
  }

  return worst === 0 ? 0 : FUZZY_SCORE_BASE - worst;
}

interface ScoredEntry {
  entry: IndexEntry;
  score: number;
}

function rank(matches: ScoredEntry[]): ScoredEntry[] {
  return matches.sort(
    (a, b) =>
      b.score - a.score ||
      a.entry.name.length - b.entry.name.length ||
      a.entry.order - b.entry.order
  );
}

export function searchRecords(
  index: RecordSearchIndex,
  rawQuery: string,
  { limit = DEFAULT_LIMIT, boost }: RecordSearchOptions = {}
): ExerciseLibraryRecord[] {
  const query = normalizeSearchText(rawQuery);
  if (query === '') return [];
  const queryTokens = tokenize(query);

  const strict: ScoredEntry[] = [];
  const unmatched: IndexEntry[] = [];
  for (const entry of index.entries) {
    const score = scoreStrict(entry, query, queryTokens);
    if (score > 0) strict.push({ entry, score });
    else unmatched.push(entry);
  }

  const matches = strict;
  if (strict.length < FUZZY_BELOW) {
    for (const entry of unmatched) {
      const score = scoreFuzzy(entry, queryTokens);
      if (score > 0) matches.push({ entry, score });
    }
  }

  if (boost) {
    for (const match of matches) match.score += boost(match.entry.record);
  }

  return rank(matches)
    .slice(0, limit)
    .map((match) => match.entry.record);
}
