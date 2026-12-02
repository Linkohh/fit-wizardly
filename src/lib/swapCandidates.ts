import { normalizeSearchText } from '@/features/exercise-library/recordSearch';
import type { Exercise } from '@/types/fitness';

export interface SwapCandidateOptions {
  /** Equipment the user has. Empty or missing means no restriction. */
  allowedEquipment?: readonly string[];
  search?: string;
  limit?: number;
}

/**
 * Same rule the plan generator and suggestions use: every piece of equipment the
 * exercise needs must be available. Bodyweight is always available, so an
 * exercise that needs only your body is never hidden.
 */
export function isEquipmentAvailable(
  exercise: Exercise,
  allowedEquipment: readonly string[] | undefined
): boolean {
  if (!allowedEquipment || allowedEquipment.length === 0) return true;
  return exercise.equipment.every((item) => item === 'bodyweight' || allowedEquipment.includes(item));
}

// The same exercise objects are ranked on every keystroke; normalize their text once.
const normalizedNames = new WeakMap<Exercise, string>();
const normalizedRelated = new WeakMap<Exercise, string>();

function nameOf(exercise: Exercise) {
  let value = normalizedNames.get(exercise);
  if (value === undefined) {
    value = normalizeSearchText(exercise.name);
    normalizedNames.set(exercise, value);
  }
  return value;
}

function relatedTextOf(exercise: Exercise) {
  let value = normalizedRelated.get(exercise);
  if (value === undefined) {
    value = normalizeSearchText(
      [...exercise.primaryMuscles, ...exercise.secondaryMuscles, ...exercise.equipment].join(' ')
    );
    normalizedRelated.set(exercise, value);
  }
  return value;
}

function sharedCount<T>(left: readonly T[], right: readonly T[]) {
  return left.filter((item) => right.includes(item)).length;
}

/** Whether a candidate is a plausible replacement at all: same pattern or a shared main muscle. */
function isRelated(candidate: Exercise, current: Exercise) {
  return (
    sharedCount(candidate.primaryMuscles, current.primaryMuscles) > 0 ||
    sharedCount(candidate.patterns, current.patterns) > 0
  );
}

/** How good a replacement the candidate is. Higher is better. */
function similarity(candidate: Exercise, current: Exercise): number {
  let score = 0;
  const sharedPrimary = sharedCount(candidate.primaryMuscles, current.primaryMuscles);

  if (sharedPrimary > 0) score += 4 + Math.min(sharedPrimary, 2) - 1;
  else if (sharedCount(candidate.secondaryMuscles, current.primaryMuscles) > 0) score += 1;
  if (sharedCount(candidate.patterns, current.patterns) > 0) score += 3;
  if (candidate.type && candidate.type === current.type) score += 1;
  if (candidate.category && candidate.category === current.category) score += 1;
  if (sharedCount(candidate.equipment, current.equipment) > 0) score += 1;
  if (candidate.difficulty && candidate.difficulty !== 'All Levels' && candidate.difficulty === current.difficulty) {
    score += 1;
  }
  return score;
}

/** Text relevance of a search against an exercise, or 0 for no match. */
function textRelevance(candidate: Exercise, query: string, tokens: string[]): number {
  const name = nameOf(candidate);
  if (name === query) return 60;
  if (name.startsWith(query)) return 40;
  if (` ${name}`.includes(` ${query}`)) return 30;
  if (tokens.every((token) => name.includes(token))) return 20;

  const related = relatedTextOf(candidate);
  if (tokens.every((token) => name.includes(token) || related.includes(token))) return 10;
  return 0;
}

/**
 * Replacement suggestions for an exercise, best first.
 *
 * Without a search, only exercises that share a main muscle or movement pattern
 * are considered, ranked by how close they are. With a search, anything the user
 * can do with their equipment may match, ranked by how well the text fits, then
 * by how close a replacement it is. Duplicates by name (the same exercise from
 * two sources) are listed once, the current exercise is never listed, and the
 * ranking happens before the limit so the best matches are never cut.
 */
export function rankSwapCandidates(
  database: readonly Exercise[],
  current: Exercise,
  { allowedEquipment, search = '', limit = 6 }: SwapCandidateOptions = {}
): Exercise[] {
  const query = normalizeSearchText(search);
  const tokens = query === '' ? [] : query.split(' ');
  const currentName = normalizeSearchText(current.name);
  const seen = new Set<string>([currentName]);
  const scored: Array<{ exercise: Exercise; text: number; fit: number; order: number }> = [];

  database.forEach((exercise, order) => {
    if (exercise.id === current.id) return;
    if (!isEquipmentAvailable(exercise, allowedEquipment)) return;

    const name = nameOf(exercise);
    if (seen.has(name)) return;

    const text = query === '' ? 0 : textRelevance(exercise, query, tokens);
    if (query !== '' && text === 0) return;
    if (query === '' && !isRelated(exercise, current)) return;

    seen.add(name);
    scored.push({ exercise, text, fit: similarity(exercise, current), order });
  });

  return scored
    .sort(
      (a, b) =>
        b.text - a.text ||
        b.fit - a.fit ||
        a.exercise.name.length - b.exercise.name.length ||
        a.order - b.order
    )
    .slice(0, limit)
    .map((entry) => entry.exercise);
}
