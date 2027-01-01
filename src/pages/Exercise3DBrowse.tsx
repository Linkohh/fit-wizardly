import { useState } from 'react';
import { useDesktopAutoFocus } from '@/hooks/useDesktopAutoFocus';
import { Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { BackButton } from '@/components/navigation/BackButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Exercise3DFavoriteButton } from '@/features/exercise-3d/components/Exercise3DFavoriteButton';
import { Exercise3DSheet } from '@/features/exercise-3d/components/Exercise3DSheet';
import catalog from '@/features/exercise-3d/data/fullMotionCatalog.json';
import { motionFavoriteId } from '@/features/exercise-3d/favorites';
import { localizeMuscle } from '@/features/exercise-3d/localize3D';
import type { MotionExercise } from '@/features/exercise-3d/motionCatalog';
import { isExercise3DEnabled } from '@/lib/featureFlags';
import { cn } from '@/lib/utils';
import { usePreferencesStore } from '@/stores/preferencesStore';

const motions: MotionExercise[] = [...catalog].sort((a, b) => a.name.localeCompare(b.name, 'en'));
const muscleNames = [...new Set(motions.flatMap((motion) => motion.muscles.map((m) => m.name)))];

/** Every movement in the 3D set, whether or not the library has written steps for it. */
export default function Exercise3DBrowsePage() {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('');
  const [selected, setSelected] = useState<MotionExercise | null>(null);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const searchRef = useDesktopAutoFocus<HTMLInputElement>();
  const favorites = usePreferencesStore((state) => state.favorites);

  if (!isExercise3DEnabled()) return <Navigate to="/exercises" replace />;

  const needle = query.trim().toLowerCase();
  const saved = new Set(favorites);
  const noFavoritesYet =
    onlyFavorites && !motions.some((motion) => saved.has(motionFavoriteId(motion.id)));
  const matches = motions.filter(
    (motion) =>
      (!onlyFavorites || saved.has(motionFavoriteId(motion.id))) &&
      motion.name.toLowerCase().includes(needle) &&
      (!muscle || motion.muscles.some((m) => m.name === muscle))
  );
  const muscles = muscleNames
    .map((name) => ({ name, label: localizeMuscle(t, name) }))
    .sort((a, b) => a.label.localeCompare(b.label, i18n.language));

  return (
    <div className="container mx-auto min-h-dvh max-w-5xl space-y-6 px-4 py-8">
      <div>
        <BackButton fallbackPath="/exercises" />
        <h1 className="mt-2 font-display text-3xl font-bold">{t('browse3d.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('browse3d.intro')}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          ref={searchRef}
          type="search"
          aria-label={t('browse3d.search')}
          placeholder={t('browse3d.search')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-h-11 flex-1 text-base"
        />
        <select
          aria-label={t('browse3d.muscle')}
          value={muscle}
          onChange={(event) => setMuscle(event.target.value)}
          className="min-h-11 rounded-md border border-border bg-background px-3 text-base text-foreground"
        >
          <option value="">{t('browse3d.all_muscles')}</option>
          {muscles.map(({ name, label }) => (
            <option key={name} value={name}>
              {label}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          aria-pressed={onlyFavorites}
          onClick={() => setOnlyFavorites((value) => !value)}
          className={cn('min-h-11 gap-2', onlyFavorites && 'border-primary bg-primary/10 text-foreground')}
        >
          <Heart aria-hidden="true" className={cn('h-4 w-4', onlyFavorites && 'fill-current text-primary')} />
          {t('exercises.library.filters.favorites')}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {t('browse3d.count', { total: matches.length })}
      </p>
      {matches.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t(noFavoritesYet ? 'exercises.library.list.no_favorites_description' : 'browse3d.empty')}
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((motion) => (
            <li
              key={motion.id}
              className="flex items-center rounded-lg border border-border bg-card pr-1 hover:bg-muted [content-visibility:auto] [contain-intrinsic-size:auto_4rem]"
            >
              <button
                type="button"
                onClick={() => setSelected(motion)}
                className="flex min-h-16 min-w-0 flex-1 flex-col justify-center self-stretch rounded-lg px-4 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span className="text-sm font-semibold">{motion.name}</span>
                <span className="text-xs text-muted-foreground">
                  {motion.muscles
                    .slice(0, 3)
                    .map((m) => localizeMuscle(t, m.name))
                    .join(' · ')}
                </span>
              </button>
              <Exercise3DFavoriteButton motionId={motion.id} name={motion.name} />
            </li>
          ))}
        </ul>
      )}
      <Exercise3DSheet
        target={selected && { exercise: { id: `motion:${selected.id}`, name: selected.name }, motion: selected }}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
