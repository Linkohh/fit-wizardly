import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { localizeMuscle } from '@/features/exercise-3d/localize3D';
import type { MotionExercise } from '@/features/exercise-3d/motionCatalog';
import { resolveExerciseLibraryDisplayContent } from '../display';
import type { ExerciseLibraryRecord } from '../types';

export type FavoriteItem =
  | { id: string; record: ExerciseLibraryRecord }
  | { id: string; motion: MotionExercise };

interface FavoritesStripProps {
  items: FavoriteItem[];
  onSelectRecord: (record: ExerciseLibraryRecord, trigger: HTMLElement) => void;
  onSelectMotion: (motion: MotionExercise) => void;
}

/** Saved exercises near the top: a swipeable row on phones, a grid on wider screens. */
export function FavoritesStrip({ items, onSelectRecord, onSelectMotion }: FavoritesStripProps) {
  const { t, i18n } = useTranslation();
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="favorites-heading" className="space-y-2">
      <h2 id="favorites-heading" className="text-lg font-bold text-foreground">
        {t('exercises.library.favorites_strip.title')}
      </h2>
      <ul className="flex snap-x gap-2 overflow-x-auto p-1 md:grid md:grid-cols-3 md:overflow-visible xl:grid-cols-4 2xl:grid-cols-6">
        {items.map((item) => {
          const is3D = 'motion' in item;
          const name = is3D
            ? item.motion.name
            : resolveExerciseLibraryDisplayContent(item.record, i18n.language).name;
          const muscle = is3D
            ? item.motion.muscles[0] && localizeMuscle(t, item.motion.muscles[0].name)
            : item.record.primaryMuscles[0];
          return (
            <li key={item.id} className="w-44 shrink-0 snap-start md:w-auto">
              <button
                type="button"
                onClick={(event) =>
                  is3D ? onSelectMotion(item.motion) : onSelectRecord(item.record, event.currentTarget)
                }
                className="flex h-full min-h-20 w-full flex-col items-start justify-between gap-1 rounded-lg border border-border bg-card px-3 py-2 text-left hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="line-clamp-2 text-sm font-semibold text-foreground">{name}</span>
                <span className="flex w-full items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="truncate">{muscle}</span>
                  {is3D && <Badge variant="outline">3D</Badge>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
