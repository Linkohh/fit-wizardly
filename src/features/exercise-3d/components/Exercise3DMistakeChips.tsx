import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { MotionMistake } from '../motionCatalog';

interface Exercise3DMistakeChipsProps {
  mistakes: readonly MotionMistake[];
  onPick: (mistakeId: string) => void;
}

/** One button per common mistake; each opens the 3D guide on that comparison. */
export function Exercise3DMistakeChips({ mistakes, onPick }: Exercise3DMistakeChipsProps) {
  const { t } = useTranslation();
  if (!mistakes.length) return null;

  return (
    <div className="flex flex-wrap gap-2 py-1">
      {mistakes.map((mistake) => (
        <Button
          key={mistake.id}
          type="button"
          variant="outline"
          size="sm"
          className="h-auto min-h-9 whitespace-normal rounded-full text-left text-xs"
          onClick={() => onPick(mistake.id)}
        >
          {t('exerciseGuide.avoidMistake', { mistake: mistake.label })}
        </Button>
      ))}
    </div>
  );
}
