import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { BackButton } from '@/components/navigation/BackButton';
import { Input } from '@/components/ui/input';
import { Exercise3DSheet } from '@/features/exercise-3d/components/Exercise3DSheet';
import catalog from '@/features/exercise-3d/data/fullMotionCatalog.json';
import { localizeMuscle } from '@/features/exercise-3d/localize3D';
import type { MotionExercise } from '@/features/exercise-3d/motionCatalog';
import { isExercise3DEnabled } from '@/lib/featureFlags';

const motions: MotionExercise[] = [...catalog].sort((a, b) => a.name.localeCompare(b.name, 'en'));
const muscleNames = [...new Set(motions.flatMap((motion) => motion.muscles.map((m) => m.name)))];

/** Every movement in the 3D set, whether or not the library has written steps for it. */
export default function Exercise3DBrowsePage() {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('');
  const [selected, setSelected] = useState<MotionExercise | null>(null);

  if (!isExercise3DEnabled()) return <Navigate to="/exercises" replace />;

  const needle = query.trim().toLowerCase();
  const matches = motions.filter(
    (motion) =>
      motion.name.toLowerCase().includes(needle) &&
      (!muscle || motion.muscles.some((m) => m.name === muscle))
  );
  const muscles = muscleNames
    .map((name) => ({ name, label: localizeMuscle(t, name) }))
    .sort((a, b) => a.label.localeCompare(b.label, i18n.language));

  return (
    <div className="container mx-auto min-h-screen max-w-5xl space-y-6 px-4 py-8">
      <div>
        <BackButton fallbackPath="/exercises" />
        <h1 className="mt-2 font-display text-3xl font-bold">{t('browse3d.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('browse3d.intro')}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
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
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {t('browse3d.count', { total: matches.length })}
      </p>
      {matches.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('browse3d.empty')}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((motion) => (
            <li key={motion.id} className="[content-visibility:auto] [contain-intrinsic-size:auto_4rem]">
              <button
                type="button"
                onClick={() => setSelected(motion)}
                className="flex min-h-16 w-full flex-col justify-center rounded-lg border border-border bg-card px-4 py-2 text-left hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="text-sm font-semibold">{motion.name}</span>
                <span className="text-xs text-muted-foreground">
                  {motion.muscles
                    .slice(0, 3)
                    .map((m) => localizeMuscle(t, m.name))
                    .join(' · ')}
                </span>
              </button>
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
