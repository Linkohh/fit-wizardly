import { lazy, Suspense } from 'react';
import { Dumbbell, ListChecks } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Exercise, ExercisePrescription, WizardSelections } from '@/types/fitness';
import { checkedExercise, matchesSetup, movementId } from '@/lib/equipmentRules';
import { demoMovement } from '@/lib/exerciseDemo';

const Demo = lazy(async () => ({
  default: (await import('@/features/exercise-library/components/ExerciseDemonstration'))
    .ExerciseDemonstration,
}));
const demoAliases: Record<string, string> = {
  bench_press: 'wger:73',
  push_up: 'wger:1551',
  dead_bug: 'wger:178',
  bird_dog_basic: 'wger:1572',
};

export function EquipmentChecklist({ items }: { items: ExercisePrescription[] }) {
  const { t } = useTranslation();
  const tools = [
    ...new Set(
      items.flatMap((item) => {
        const exercise = checkedExercise(item.exercise);
        return exercise.needsReview ? [] : exercise.equipment;
      })
    ),
  ];
  if (!tools.length) return null;
  return (
    <details className="mb-4 rounded-xl border px-3">
      <summary className="cursor-pointer py-3 text-sm font-medium">
        <ListChecks aria-hidden className="mr-2 inline size-4" />
        {t('gear.checklist')} ({tools.length})
      </summary>
      <ul className="pb-2">
        {tools.map((item) => (
          <li key={item}>
            <label className="flex items-center gap-2 py-2 text-sm">
              <input type="checkbox" />
              {t('gear.' + item, { defaultValue: item.replaceAll('_', ' ') })}
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function ExerciseSetup({
  exercise: raw,
  selections,
  excluded = [],
}: {
  exercise: Exercise;
  selections?: WizardSelections;
  excluded?: string[];
}) {
  const { t } = useTranslation();
  const exercise = checkedExercise(raw);
  const available = selections?.equipment.filter((item) => !excluded.includes(item));
  const valid = matchesSetup(exercise, available, selections?.constraints, selections?.experienceLevel);
  if (exercise.needsReview) return <p className="text-sm text-warning">{t('gear.unverified')}</p>;
  const id = movementId(exercise);
  const demoId = demoAliases[id] ?? exercise.id;
  const setup = t('gear.' + id + '_setup', {
    defaultValue: exercise.cues?.[0] || exercise.description?.split('. ')[0] || '',
  });
  const tools = exercise.equipment
    .map((item) => t('gear.' + item, { defaultValue: item.replaceAll('_', ' ') }))
    .join(' + ');
  return (
    <div className="mt-1 text-sm">
      <details>
        <summary className="cursor-pointer py-2 font-medium">
          <Dumbbell className="mr-1 inline size-4 text-primary" aria-hidden />
          {tools}
        </summary>
        <p className="mb-2 text-muted-foreground">{setup || t('gear.prepare', { tools })}</p>
        {demoMovement(demoId) && (
          <Suspense fallback={<p role="status">{t('common.loading')}</p>}>
            <p>{t('exerciseGuide.demoNotice')}</p>
            <Demo id={demoId} name={exercise.name} infoTarget={null}>
              <span className="sr-only">{exercise.name}</span>
            </Demo>
          </Suspense>
        )}
      </details>
      {!valid && <p className="text-warning">{t('gear.unavailable')}</p>}
    </div>
  );
}
