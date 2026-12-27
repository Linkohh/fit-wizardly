import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { acceptExercise3DNotice, hasAcceptedExercise3DNotice } from '../noticeConsent';

/** Says what will be downloaded, and renders nothing that downloads until asked. */
export function Exercise3DNoticeGate({ className, children }: { className?: string; children: ReactNode }) {
  const { t } = useTranslation();
  const [accepted, setAccepted] = useState(hasAcceptedExercise3DNotice);

  if (accepted) return <>{children}</>;

  return (
    <div className={cn('flex min-h-40 flex-col items-center justify-center gap-4 px-6 text-center', className)}>
      <p className="text-sm leading-relaxed text-foreground/80">{t('exerciseGuide.notice3d')}</p>
      <Button
        type="button"
        // Fixed violet: the dark theme's primary is too light for white text.
        className="bg-violet-700 text-white hover:bg-violet-600"
        onClick={() => {
          acceptExercise3DNotice();
          setAccepted(true);
        }}
      >
        {t('exerciseGuide.load3d')}
      </Button>
    </div>
  );
}
