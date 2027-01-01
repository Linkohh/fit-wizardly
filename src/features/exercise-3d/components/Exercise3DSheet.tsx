import { lazy, Suspense, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
import { useContainerRect } from '@/components/foldable/useContainerRect';
import { useViewportTier } from '@/hooks/use-mobile';
import { getExerciseDisplayName } from '@/lib/exerciseDisplay';
import { getAvailableExercise3D, getBrowsedExercise3D } from '../availability';
import type { MotionExercise } from '../motionCatalog';
import type { Exercise3DRef } from '../motionMap';
import { useFoldableStore } from '@/stores/useFoldableStore';
import { Exercise3DFavoriteButton } from './Exercise3DFavoriteButton';
import { Exercise3DLoadBoundary } from './Exercise3DLoadBoundary';
import { Exercise3DNoticeGate } from './Exercise3DNoticeGate';

const LazyExercise3DViewer = lazy(() => import('./Exercise3DViewer'));

export interface Exercise3DTarget {
  exercise: Exercise3DRef & { name: string; localizedNames?: Record<string, string> };
  mistakeId?: string;
  /** Set by the browse screen, whose movements need no matching exercise. */
  motion?: MotionExercise;
}

interface Exercise3DSheetProps {
  target: Exercise3DTarget | null;
  onClose: () => void;
}

// Half open like a laptop: the window fills the screen and the player stops at the fold.
const surfaceClassName =
  'border-border bg-background text-foreground tabletop:!h-dvh tabletop:!max-h-dvh tabletop:!w-screen tabletop:!max-w-none tabletop:!top-0 tabletop:!left-0 tabletop:!translate-x-0 tabletop:!translate-y-0 tabletop:!mt-0 tabletop:!pt-[env(safe-area-inset-top,0px)]';

function SheetBody({ target, title }: { target: Exercise3DTarget; title: string }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  // How far down the player starts, which differs between the dialog and the drawer.
  const hinge = useFoldableStore((state) => state.hingeRect);
  const [playerRef, player] = useContainerRect(hinge);
  const available = target.motion
    ? getBrowsedExercise3D(target.motion)
    : getAvailableExercise3D(target.exercise);
  const message = (text: string) => (
    <div role="status" className="flex min-h-40 items-center justify-center px-4 text-center text-sm text-foreground/80">
      {text}
    </div>
  );

  return (
    <>
      {!available || failed ? (
        message(t('exerciseGuide.viewer3dFailed'))
      ) : (
        <Exercise3DNoticeGate>
          <Exercise3DLoadBoundary onError={() => setFailed(true)}>
            <Suspense fallback={message(t('exerciseGuide.loading3d'))}>
              <div ref={playerRef} style={player ? ({ '--player-top': `${player.top}px` } as CSSProperties) : undefined}>
                <LazyExercise3DViewer
                  motion={available.motion}
                  baseUrl={available.baseUrl}
                  exerciseName={title}
                  heroClassName="h-[min(42svh,22rem)] min-h-[14rem] supports-[height:100dvh]:h-[min(42dvh,22rem)] tabletop:!h-[calc(var(--fold-top,50dvh)-var(--player-top,8rem))] tabletop:!min-h-0"
                  initialMistakeId={target.mistakeId}
                  onUnavailable={() => setFailed(true)}
                />
              </div>
            </Suspense>
          </Exercise3DLoadBoundary>
        </Exercise3DNoticeGate>
      )}
    </>
  );
}

/** One shared 3D guide per screen: a bottom drawer on phones, a dialog otherwise. */
export function Exercise3DSheet({ target, onClose }: Exercise3DSheetProps) {
  const { t, i18n } = useTranslation();
  const livePhone = useViewportTier() === 'phone';
  // Chosen when the sheet opens and kept until it closes: swapping drawer for dialog on a
  // rotate or unfold would remount the player and lose the person's place.
  const heldPhoneRef = useRef<boolean | null>(null);
  heldPhoneRef.current = target ? (heldPhoneRef.current ?? livePhone) : null;
  const isPhone = heldPhoneRef.current;
  // There is no Radix trigger, so remember the opener and hand focus back to it.
  const openerRef = useRef<HTMLElement | null>(null);

  if (!target) return null;

  const title = getExerciseDisplayName(target.exercise, i18n.language);
  const body: ReactNode = <SheetBody key={`${target.exercise.id}:${target.mistakeId ?? ''}`} target={target} title={title} />;
  const heart = target.motion && (
    <Exercise3DFavoriteButton motionId={target.motion.id} name={title} />
  );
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
          <div className="flex items-center justify-between gap-3 px-4 py-2">
            <DrawerTitle className="min-w-0 flex-1 font-display text-lg font-semibold">{title}</DrawerTitle>
            {heart}
            <button
              type="button"
              onClick={onClose}
              aria-label={t('exerciseGuide.closeDetails')}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-background/85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <DrawerDescription className="sr-only">{title}</DrawerDescription>
          <div className="overflow-y-auto pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]">{body}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent {...focusProps} className={`[&>button]:rounded-full [&>button]:bg-background/85 [&>button]:opacity-100 max-h-[90dvh] max-w-2xl gap-0 overflow-y-auto p-0 sm:p-0 ${surfaceClassName}`}>
        <div className="flex items-center gap-2 py-4 pl-4 pr-16">
          <DialogTitle className="min-w-0 flex-1 font-display">{title}</DialogTitle>
          {heart}
        </div>
        <DialogDescription className="sr-only">{title}</DialogDescription>
        {body}
      </DialogContent>
    </Dialog>
  );
}
