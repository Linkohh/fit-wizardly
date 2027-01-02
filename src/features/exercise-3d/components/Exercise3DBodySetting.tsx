import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { isExercise3DEnabled } from '@/lib/featureFlags';
import { useExercise3DBodyPref } from '../bodyPrefs';

/** Default body model for the 3D guides; a display choice kept only on this device. */
export function Exercise3DBodySetting() {
  const { t } = useTranslation();
  const { sex, setSex } = useExercise3DBodyPref();

  if (!isExercise3DEnabled()) return null;

  return (
    <div className="space-y-1.5 px-1 py-1">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-sm font-medium">{t('exerciseGuide.bodyModelLabel')}</span>
        <div role="group" aria-label={t('exerciseGuide.bodyModelLabel')} className="flex gap-1">
          {(['female', 'male'] as const).map((option) => (
            <Button
              key={option}
              type="button"
              size="sm"
              variant={sex === option ? 'default' : 'outline'}
              aria-pressed={sex === option}
              onClick={() => setSex(option)}
            >
              {t(option === 'female' ? 'exerciseGuide.bodyFemale' : 'exerciseGuide.bodyMale')}
            </Button>
          ))}
        </div>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{t('exerciseGuide.privacy3dNote')}</p>
    </div>
  );
}
