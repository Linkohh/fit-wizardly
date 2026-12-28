import { useEffect, useMemo, useState } from 'react';
import { isExercise3DEnabled } from '@/lib/featureFlags';
import type { MotionExercise } from './motionCatalog';

/** 3D movements share the saved favorites list with library exercises, under their own prefix. */
const PREFIX = 'motion:';

export const motionFavoriteId = (motionId: string) => `${PREFIX}${motionId}`;

/**
 * Saved 3D movements, in the order of the saved list. The full 3D list is large,
 * so it is only downloaded once something on it has been saved.
 */
export function useFavoriteMotions(favorites: readonly string[]): MotionExercise[] {
  const wanted = isExercise3DEnabled() && favorites.some((id) => id.startsWith(PREFIX));
  const [catalog, setCatalog] = useState<ReadonlyMap<string, MotionExercise> | null>(null);

  useEffect(() => {
    if (!wanted || catalog) return;
    let cancelled = false;
    void import('./data/fullMotionCatalog.json')
      .then(({ default: motions }) => {
        if (!cancelled) setCatalog(new Map(motions.map((motion) => [motionFavoriteId(motion.id), motion])));
      })
      .catch(() => {
        // Offline before the list was ever fetched: the other favorites still show.
      });
    return () => {
      cancelled = true;
    };
  }, [wanted, catalog]);

  return useMemo(
    () => (wanted && catalog ? favorites.flatMap((id) => catalog.get(id) ?? []) : []),
    [wanted, catalog, favorites]
  );
}
