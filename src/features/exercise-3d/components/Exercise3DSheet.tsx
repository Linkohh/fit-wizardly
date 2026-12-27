import { lazy, Suspense, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { useViewportTier } from '@/hooks/use-mobile';
import { getExerciseDisplayName } from '@/lib/exerciseDisplay';
import { getAvailableExercise3D } from '../availability';
import type { Exercise3DRef } from '../motionMap';
import { acceptExercise3DNotice, hasAcceptedExercise3DNotice } from '../noticeConsent';

const LazyExercise3DViewer = lazy(() => import('./Exercise3DViewer'));

export interface Exercise3DTarget {
  exercise: Exercise3DRef & { name: string; localizedNames?: Record<string, string> };
  mistakeId?: string;
}

interface Exercise3DSheetProps {
  target: Exercise3DTarget | null;
  onClose: () => void;
}

const surfaceClassName =
  'border-white/10 bg-[linear-gradient(180deg,rgba(13,8,24,0.98),rgba(10,7,18,0.98))] text-white';

function SheetBody({ target, title }: { target: Exercise3DTarget; title: string }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const [accepted, setAccepted] = useState(hasAcceptedExercise3DNotice);
  const available = getAvailableExercise3D(target.exercise);
  const message = (text: string) => (
    <div role="status" className="flex min-h-40 items-center justify-center px-4 text-center text-sm text-white/80">
      {text}
    </div>
  );

  return (
    <>
      {!available || failed ? (
        message(t('exerciseGuide.viewer3dFailed'))
      ) : !accepted ? (
        // Nothing is downloaded until this button is pressed.
        <div className="flex min-h-40 flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-sm leading-relaxed text-white/80">{t('exerciseGuide.notice3d')}</p>
          <Button
            type="button"
            // Fixed violet: the sheet is always dark, and the theme's primary is too light for white text.
            className="bg-violet-700 text-white hover:bg-violet-600"
            onClick={() => {
              acceptExercise3DNotice();
              setAccepted(true);
            }}
          >
            {t('exerciseGuide.load3d')}
          </Button>
        </div>
      ) : (
        <Suspense fallback={message(t('exerciseGuide.loading3d'))}>
          <LazyExercise3DViewer
            motion={available.motion}
            baseUrl={available.baseUrl}
            exerciseName={title}
            heroClassName="h-[min(42svh,22rem)] supports-[height:100dvh]:h-[min(42dvh,22rem)]"
            initialMistakeId={target.mistakeId}
            onUnavailable={() => setFailed(true)}
          />
        </Suspense>
      )}
      <div className="space-y-1 p-4 text-xs leading-relaxed text-white/60">
        {accepted ? <p>{t('exerciseGuide.notice3d')}</p> : null}
        <p>
          {t('exerciseGuide.credits3d')}
          {' · '}
          <a className="underline" href="https://opensource.org/licenses/MIT" target="_blank" rel="noreferrer">
            MIT
          </a>
        </p>
      </div>
    </>
  );
}

/** One shared 3D guide per screen: a bottom drawer on phones, a dialog otherwise. */
export function Exercise3DSheet({ target, onClose }: Exercise3DSheetProps) {
  const { i18n } = useTranslation();
  const isPhone = useViewportTier() === 'phone';
  // There is no Radix trigger, so remember the opener and hand focus back to it.
  const openerRef = useRef<HTMLElement | null>(null);

  if (!target) return null;

  const title = getExerciseDisplayName(target.exercise, i18n.language);
  const body: ReactNode = <SheetBody key={`${target.exercise.id}:${target.mistakeId ?? ''}`} target={target} title={title} />;
  const focusProps = {
    onOpenAutoFocus: () => {
      openerRef.current = document.activeElement as HTMLElement | null;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      openerRef.current?.focus();
    },
  };
  const onOpenChange = (open: boolean) => {
    if (!open) onClose();
  };

  if (isPhone) {
    return (
      <Drawer open onOpenChange={onOpenChange}>
        <DrawerContent {...focusProps} className={`max-h-[92dvh] ${surfaceClassName}`}>
          <DrawerTitle className="px-4 py-3 text-lg font-semibold">{title}</DrawerTitle>
          <DrawerDescription className="sr-only">{title}</DrawerDescription>
          <div className="overflow-y-auto pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]">{body}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent {...focusProps} className={`max-h-[90dvh] max-w-2xl gap-0 overflow-y-auto p-0 sm:p-0 ${surfaceClassName}`}>
        <DialogTitle className="px-4 py-3 pr-12">{title}</DialogTitle>
        <DialogDescription className="sr-only">{title}</DialogDescription>
        {body}
      </DialogContent>
    </Dialog>
  );
}
