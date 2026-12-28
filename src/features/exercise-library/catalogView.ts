import { resolveExercise3DMotionId } from '@/features/exercise-3d/motionMap';
import { getRecordSearchIndex, searchRecords } from './recordSearch';
import type { ExerciseLibraryFilterState, ExerciseLibraryRecord } from './types';
import { normalizeFilterValue } from './utils';

/** Boosts stay under 10 so they only reorder results inside one relevance tier. */
const FAVORITE_BOOST = 8;
const SETUP_BOOST = 4;

export interface CatalogViewOptions {
  filters: ExerciseLibraryFilterState;
  /** Ids to float to the top. Pass a snapshot so cards do not jump when one is toggled. */
  favoriteIds?: ReadonlySet<string>;
  /** Only keep favorites (uses `liveFavoriteIds`, so un-favoriting removes the card). */
  onlyFavorites?: boolean;
  liveFavoriteIds?: ReadonlySet<string>;
  /** Score per record id for how well it fits the user's wizard muscles and equipment. */
  setupScores?: ReadonlyMap<string, number>;
  onlyFitsSetup?: boolean;
  /** Only keep exercises that have a curated 3D demonstration. */
  only3D?: boolean;
  has3D?: (record: ExerciseLibraryRecord) => boolean;
}

function matchesFilterValue(filterValue: string, candidate: string[]) {
  if (filterValue === 'all') return true;
  const wanted = normalizeFilterValue(filterValue);
  return candidate.some((item) => normalizeFilterValue(item) === wanted);
}

/**
 * How well each record fits the user's setup: 4 points per wanted muscle and
 * 2 per owned piece of equipment that appears in the record's search text.
 * Records that match nothing are left out of the map.
 */
export function getSetupScores(
  records: readonly ExerciseLibraryRecord[],
  targetMuscles: readonly string[],
  equipment: readonly string[]
): Map<string, number> {
  const scores = new Map<string, number>();
  if (targetMuscles.length === 0 && equipment.length === 0) return scores;

  const muscles = targetMuscles.map((item) => item.replace(/_/g, ' ').toLowerCase());
  const gear = equipment.map((item) => item.replace(/_/g, ' ').toLowerCase());

  for (const record of records) {
    let score = 0;
    for (const muscle of muscles) if (record.searchText.includes(muscle)) score += 4;
    for (const item of gear) if (record.searchText.includes(item)) score += 2;
    if (score > 0) scores.set(record.id, score);
  }
  return scores;
}

/**
 * The list the user sees.
 *
 * With a search: ranked by relevance (see recordSearch.ts), with favorites and
 * setup-fitting exercises nudged ahead inside the same relevance tier.
 * Without a search: favorites first, then exercises that fit the setup, then
 * the rest, each group in catalog order.
 * Category, muscle and equipment filters, and the favorites / setup toggles,
 * are applied on top.
 */
export function buildCatalogView(
  records: readonly ExerciseLibraryRecord[],
  {
    filters,
    favoriteIds,
    onlyFavorites = false,
    liveFavoriteIds,
    setupScores,
    onlyFitsSetup = false,
    only3D = false,
    has3D,
  }: CatalogViewOptions
): ExerciseLibraryRecord[] {
  const hasSearch = filters.search.trim() !== '';
  const boost = (record: ExerciseLibraryRecord) =>
    (favoriteIds?.has(record.id) ? FAVORITE_BOOST : 0) + (setupScores?.has(record.id) ? SETUP_BOOST : 0);

  let ordered: ExerciseLibraryRecord[];
  if (hasSearch) {
    ordered = searchRecords(getRecordSearchIndex(records), filters.search, {
      limit: records.length,
      boost,
    });
  } else {
    const group = (record: ExerciseLibraryRecord) =>
      favoriteIds?.has(record.id) ? 0 : setupScores?.has(record.id) ? 1 : 2;
    // Array.prototype.sort is stable, so each group keeps the catalog order.
    ordered = [...records].sort((a, b) => group(a) - group(b));
  }

  const category = filters.category === 'all' ? null : normalizeFilterValue(filters.category);

  return ordered.filter((record) => {
    if (category !== null && normalizeFilterValue(record.category.name) !== category) return false;
    if (!matchesFilterValue(filters.muscle, record.primaryMuscles.concat(record.secondaryMuscles))) return false;
    if (!matchesFilterValue(filters.equipment, record.equipment)) return false;
    if (onlyFavorites && !(liveFavoriteIds ?? favoriteIds)?.has(record.id)) return false;
    if (onlyFitsSetup && !setupScores?.has(record.id)) return false;
    if (only3D && !(has3D ? has3D(record) : resolveExercise3DMotionId(record) !== null)) {
      return false;
    }
    return true;
  });
}
