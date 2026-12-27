import { lazy, Suspense, useCallback, useId, useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Box, Heart, Link2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { findMatchingMotionMuscleIndex, useExercise3D } from '@/features/exercise-3d';
import { usePreferencesStore } from '@/hooks/useUserPreferences';
import { useTrackExerciseView } from '@/hooks/useExerciseInteraction';
import { useHaptics } from '@/hooks/useHaptics';
import { useViewportTier, type ViewportTier } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { resolveExerciseLibraryDisplayContent } from '../display';
import { resolveExerciseLibraryMedia } from '../media';
import type { ExerciseLibraryRecord } from '../types';
import { ExerciseCredits } from './ExerciseCredits';
import { ExerciseInstructions, ExerciseWalkthrough } from './ExerciseInstructions';
import { ExerciseDemonstration } from './ExerciseDemonstration';
import { ExerciseLibraryMedia } from './ExerciseLibraryMedia';

const LazyExercise3DViewer = lazy(() => import('@/features/exercise-3d/components/Exercise3DViewer'));

interface ExerciseLibraryDetailModalProps {
  exercise: ExerciseLibraryRecord | null;
  relatedExercises: ExerciseLibraryRecord[];
  onClose: () => void;
  onCloseAutoFocus?: (event: Event) => void;
  onSelectRelated: (exercise: ExerciseLibraryRecord) => void;
}

type DetailSurfaceMode = ViewportTier;

function getDetailHeroClassName(surfaceMode: DetailSurfaceMode) {
  if (surfaceMode === 'phone') {
    return 'h-[min(36svh,19rem)] supports-[height:100dvh]:h-[min(36dvh,19rem)]';
  }

  if (surfaceMode === 'tablet') {
    return 'h-[min(38svh,23rem)] supports-[height:100dvh]:h-[min(38dvh,23rem)]';
  }

  return 'h-[min(40svh,18rem)] min-h-[18rem]';
}

function DetailBody({
  exercise,
  relatedExercises,
  onSelectRelated,
  onClose,
  surfaceMode,
  onShow3dChange,
  locale,
}: {
  exercise: ExerciseLibraryRecord;
  relatedExercises: ExerciseLibraryRecord[];
  onSelectRelated: (exercise: ExerciseLibraryRecord) => void;
  onClose: () => void;
  surfaceMode: DetailSurfaceMode;
  onShow3dChange: (showing: boolean) => void;
  locale: string;
}) {
  const { t } = useTranslation();
  const haptics = useHaptics();
  const notice3dId = useId();
  const [demoInfo, setDemoInfo] = useState<HTMLDivElement | null>(null);
  const [activeMediaTab, setActiveMediaTab] = useState<'standard' | '3d'>('standard');
  const [requested3dMuscleIndex, setRequested3dMuscleIndex] = useState(0);
  const [viewer3dFailed, setViewer3dFailed] = useState(false);
  const availability3d = useExercise3D(exercise);
  const canShow3d = availability3d.status === 'ready' && !viewer3dFailed;
  const show3dTab = canShow3d && activeMediaTab === '3d';
  useEffect(() => {
    onShow3dChange(show3dTab);
    return () => onShow3dChange(false);
    // Only the tab itself should pin or release the surface.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show3dTab]);
  const { isFavorite, toggleFavorite } = usePreferencesStore();
  const favorite = isFavorite(exercise.id);
  const displayContent = resolveExerciseLibraryDisplayContent(exercise, locale);
  const standardTabLabel = useMemo(() => {
    const resolved = resolveExerciseLibraryMedia(exercise, { displayName: displayContent.name });
    if (resolved.variant === 'wger' || resolved.variant === 'override') {
      return t('exerciseGuide.wger');
    }
    if (resolved.variant === 'anatomy') {
      return t('exerciseGuide.anatomy');
    }
    return t('exerciseGuide.tabOverview');
  }, [displayContent.name, exercise, t]);
  const handle3dUnavailable = useCallback(() => {
    setViewer3dFailed(true);
    setActiveMediaTab('standard');
  }, []);
  const relatedDisplayContent = relatedExercises.map((related) => ({
    exercise: related,
    displayContent: resolveExerciseLibraryDisplayContent(related, locale),
  }));

  const handleFavoriteToggle = async () => {
    await haptics.selection();
    toggleFavorite(exercise.id);
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {surfaceMode === 'phone' ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="absolute z-10 right-4 top-[calc(env(safe-area-inset-top,0px)+0.75rem)] h-11 w-11 rounded-full border border-border bg-background/85 text-foreground/80 backdrop-blur-md hover:bg-muted/60 hover:text-foreground"
          aria-label={t('exerciseGuide.closeDetails')}
        >
          <X className="h-5 w-5" />
        </Button>
      ) : null}
      <ScrollArea className="min-h-0 flex-1">
        {canShow3d ? (
          <div
            className={cn(
              'flex items-center border-b border-border bg-muted/60 px-4 py-2.5 pr-16',
              surfaceMode === 'phone' && 'pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]'
            )}
          >
            <div
              role="group"
              aria-label={t('exerciseGuide.mediaModeLabel')}
              className="inline-flex rounded-full border border-border bg-background/85 p-1"
            >
              <button
                type="button"
                onClick={() => setActiveMediaTab('standard')}
                aria-pressed={!show3dTab}
                className={cn(
                  'min-h-9 rounded-full px-3.5 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                  !show3dTab ? 'bg-foreground/15 text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {standardTabLabel}
              </button>
              <button
                type="button"
                onClick={() => setActiveMediaTab('3d')}
                aria-pressed={show3dTab}
                aria-describedby={notice3dId}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                  show3dTab
                    ? 'bg-primary/15 text-violet-700 dark:text-violet-300'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Box aria-hidden="true" className="h-3.5 w-3.5" />
                {t('exerciseGuide.tab3d')}
              </button>
            </div>
          </div>
        ) : null}

        {canShow3d && demoInfo
          ? createPortal(
              <div className="space-y-1 leading-relaxed" data-testid="exercise-3d-details-notice">
                <p id={notice3dId}>{t('exerciseGuide.notice3d')}</p>
                {show3dTab ? (
                  <p>
                    {t('exerciseGuide.credits3d')}{' · '}
                    <a
                      className="underline"
                      href="https://opensource.org/licenses/MIT"
                      target="_blank"
                      rel="noreferrer"
                    >
                      MIT
                    </a>
                  </p>
                ) : null}
              </div>,
              demoInfo
            )
          : null}

        {show3dTab && availability3d.status === 'ready' ? (
          <Suspense
            fallback={
              <div
                role="status"
                className={cn(
                  'flex items-center justify-center border-b border-border bg-background/85 text-xs font-medium text-foreground/80',
                  getDetailHeroClassName(surfaceMode)
                )}
              >
                {t('exerciseGuide.loading3d')}
              </div>
            }
          >
            <LazyExercise3DViewer
              motion={availability3d.motion}
              baseUrl={availability3d.baseUrl}
              exerciseName={displayContent.name}
              heroClassName={getDetailHeroClassName(surfaceMode)}
              initialMuscleIndex={requested3dMuscleIndex}
              onUnavailable={handle3dUnavailable}
            />
          </Suspense>
        ) : (
          <ExerciseDemonstration
            infoTarget={demoInfo}
            id={exercise.id}
            guide={
              <ExerciseWalkthrough
                key={exercise.id + locale}
                exercise={exercise}
                locale={locale}
                description={displayContent.description}
              />
            }
            searchName={
              exercise.source === 'wger' ? (exercise.localizedContent?.en?.name ?? exercise.name) : ''
            }
            name={displayContent.name}
            mediaClassName={cn(
              'relative shrink-0 overflow-hidden border-b border-border',
              getDetailHeroClassName(surfaceMode)
            )}
          >
            <ExerciseLibraryMedia
              exercise={exercise}
              className="h-full w-full"
              roundedClassName=""
              compact={surfaceMode === 'phone'}
              allowViewToggle
            />
          </ExerciseDemonstration>
        )}
        <div
          className={cn(
            'grid gap-5 p-4 sm:p-6',
            surfaceMode === 'desktop' && 'xl:grid-cols-[minmax(0,1.75fr)_320px]'
          )}
        >
          <div className="min-w-0 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-violet-700 dark:text-violet-300">
                  {Array.from(
                    new Set([
                      exercise.category.name,
                      exercise.equipment[0],
                      exercise.primaryMuscles[0],
                    ])
                  )
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <h2 className="break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {displayContent.name}
                </h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleFavoriteToggle}
                className="pointer-events-auto h-12 w-12 shrink-0 rounded-full border border-border bg-background/85 text-foreground hover:bg-background/85 hover:text-rose-300"
                aria-label={t(favorite ? 'exerciseGuide.removeFavorite' : 'exerciseGuide.addFavorite')}
              >
                <Heart className={cn('h-5 w-5', favorite && 'fill-rose-400 text-rose-400')} />
              </Button>
            </div>
            <ExerciseInstructions
              locale={locale}
              exercise={exercise}
              description={displayContent.description}
            />
            <details className="border-y border-border py-3">
              <summary className="cursor-pointer text-sm font-semibold text-foreground marker:text-primary">
                {t('exerciseGuide.muscles')}
              </summary>{' '}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    {t('exerciseGuide.primary')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {exercise.primaryMuscles.length > 0 ? (
                      exercise.primaryMuscles.map((item, index) => {
                        const matched3dIndex =
                          canShow3d && availability3d.status === 'ready'
                            ? findMatchingMotionMuscleIndex(item, availability3d.motion.muscles)
                            : null;
                        if (matched3dIndex !== null) {
                          const isSelected =
                            show3dTab && requested3dMuscleIndex === matched3dIndex;
                          return (
                            <button
                              key={`${item}-${index}`}
                              type="button"
                              aria-label={t('exerciseGuide.highlightMuscle3d', { muscle: item })}
                              aria-pressed={isSelected}
                              onClick={() => {
                                setRequested3dMuscleIndex(isSelected ? 0 : matched3dIndex);
                                setActiveMediaTab('3d');
                              }}
                              className={cn(
                                'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                                isSelected
                                  ? 'border-primary bg-primary text-primary-foreground ring-2 ring-ring/60'
                                  : 'border-transparent bg-primary/90 text-primary-foreground hover:bg-primary hover:ring-1 hover:ring-ring/50'
                              )}
                            >
                              <Box aria-hidden="true" className="h-3 w-3" />
                              {item}
                            </button>
                          );
                        }
                        return (
                          <Badge
                            key={`${item}-${index}`}
                            className="bg-primary/90 text-primary-foreground"
                          >
                            {item}
                          </Badge>
                        );
                      })
                    ) : (
                      <span className="text-sm text-muted-foreground">{t('exerciseGuide.unspecified')}</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    {t('exerciseGuide.secondary')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {exercise.secondaryMuscles.length > 0 ? (
                      exercise.secondaryMuscles.map((item, index) => {
                        const matched3dIndex =
                          canShow3d && availability3d.status === 'ready'
                            ? findMatchingMotionMuscleIndex(item, availability3d.motion.muscles)
                            : null;
                        if (matched3dIndex !== null) {
                          const isSelected =
                            show3dTab && requested3dMuscleIndex === matched3dIndex;
                          return (
                            <button
                              key={`${item}-${index}`}
                              type="button"
                              aria-label={t('exerciseGuide.highlightMuscle3d', { muscle: item })}
                              aria-pressed={isSelected}
                              onClick={() => {
                                setRequested3dMuscleIndex(isSelected ? 0 : matched3dIndex);
                                setActiveMediaTab('3d');
                              }}
                              className={cn(
                                'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                                isSelected
                                  ? 'border-primary/70 bg-primary/15 text-violet-700 dark:text-violet-300'
                                  : 'border-border bg-foreground/5 text-muted-foreground hover:border-primary/40 hover:bg-foreground/10 hover:text-foreground'
                              )}
                            >
                              <Box aria-hidden="true" className="h-3 w-3" />
                              {item}
                            </button>
                          );
                        }
                        return (
                          <Badge
                            key={`${item}-${index}`}
                            variant="outline"
                            className="border-border bg-foreground/5 text-muted-foreground"
                          >
                            {item}
                          </Badge>
                        );
                      })
                    ) : (
                      <span className="text-sm text-muted-foreground">{t('exerciseGuide.unspecified')}</span>
                    )}
                  </div>
                </div>
              </div>
            </details>
            <details className="space-y-3">
              <summary className="cursor-pointer py-2 text-sm font-semibold text-foreground marker:text-primary">
                {t('exerciseGuide.info')}
              </summary>{' '}
              {displayContent.aliases.length > 0 ? (
                <section className="rounded-[28px] border border-border bg-foreground/5 p-5">
                  <div className="mb-3 flex items-center gap-2 text-foreground/80">
                    <Link2 className="h-4 w-4 text-violet-700 dark:text-violet-300" />
                    <h3 className="text-sm font-semibold uppercase tracking-[0.18em]">
                      {t('exerciseGuide.aliases')}
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {displayContent.aliases.map((alias, index) => (
                      <Badge
                        key={`${alias}-${index}`}
                        variant="outline"
                        className="border-border bg-foreground/5 text-foreground/78"
                      >
                        {alias}
                      </Badge>
                    ))}
                  </div>
                </section>
              ) : null}
              <section className="rounded-[28px] border border-border bg-foreground/5 p-5">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-foreground/80">
                  {t('exerciseGuide.equipment')}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {exercise.equipment.length > 0 ? (
                    exercise.equipment.map((item, index) => (
                      <Badge
                        key={`${item}-${index}`}
                        variant="outline"
                        className="border-border bg-foreground/5 text-foreground/78"
                      >
                        {item}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">{t('exerciseGuide.noEquipment')}</span>
                  )}
                </div>
              </section>
              <details>
                <summary className="cursor-pointer py-3 text-sm text-muted-foreground marker:text-primary">
                  {t('exerciseGuide.moreDetails')}
                </summary>
                <div ref={setDemoInfo} className="space-y-2 px-5 pb-4 text-sm text-foreground/80" />
                <ExerciseCredits exercise={exercise} locale={locale} />
              </details>
            </details>
          </div>
          <aside>
            {' '}
            <section className="rounded-[28px] border border-border bg-foreground/5 p-5">
              <div className="mb-4 flex items-center gap-2 text-foreground/80">
                <Link2 className="h-4 w-4 text-violet-700 dark:text-violet-300" />
                <h3 className="text-sm font-semibold uppercase tracking-[0.18em]">
                  {t('exerciseGuide.related')}
                </h3>
              </div>
              {relatedExercises.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {relatedDisplayContent.map(
                    ({ exercise: related, displayContent: relatedDisplay }) => (
                      <button
                        key={related.id}
                        type="button"
                        onClick={() => onSelectRelated(related)}
                        className="rounded-2xl border border-border bg-muted/60 p-4 text-left transition hover:border-primary/30 hover:bg-muted/60"
                      >
                        <p className="font-semibold text-foreground">{relatedDisplay.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {related.primaryMuscles[0] || related.category.name}
                        </p>
                      </button>
                    )
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t('exerciseGuide.noRelated')}
                </p>
              )}
            </section>
          </aside>
        </div>
      </ScrollArea>
    </div>
  );
}

export function ExerciseLibraryDetailModal({
  exercise,
  relatedExercises,
  onClose,
  onSelectRelated,
  onCloseAutoFocus,
}: ExerciseLibraryDetailModalProps) {
  const { i18n } = useTranslation();
  const liveTier = useViewportTier();
  // While the 3D view is open, keep its surface: a rotate or unfold would otherwise swap
  // drawer, sheet and dialog, remounting the player and dropping back to the first tab.
  const [heldTier, setHeldTier] = useState<ViewportTier | null>(null);
  const viewportTier = heldTier ?? liveTier;
  const handleShow3dChange = useCallback(
    (showing: boolean) => setHeldTier((held) => (showing ? (held ?? liveTier) : null)),
    [liveTier]
  );

  useTrackExerciseView(exercise?.id ?? null);

  if (!exercise) return null;

  const displayContent = resolveExerciseLibraryDisplayContent(exercise, i18n.language);

  if (viewportTier === 'phone') {
    return (
      <Drawer open={Boolean(exercise)} onOpenChange={(open) => !open && onClose()}>
        <DrawerContent
          onCloseAutoFocus={onCloseAutoFocus}
          data-surface="phone"
          className="h-[100svh] max-h-[100dvh] overflow-hidden border-border bg-background text-foreground supports-[height:100dvh]:h-[100dvh] pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]"
        >
          <DrawerTitle className="sr-only">{displayContent.name}</DrawerTitle>
          <DrawerDescription className="sr-only">{displayContent.name}</DrawerDescription>
          <DetailBody
            key={exercise.id}
            exercise={exercise}
            relatedExercises={relatedExercises}
            onSelectRelated={onSelectRelated}
            onClose={onClose}
            surfaceMode="phone"
            onShow3dChange={handleShow3dChange}
            locale={i18n.language}
          />
        </DrawerContent>
      </Drawer>
    );
  }

  if (viewportTier === 'tablet') {
    return (
      <Sheet open={Boolean(exercise)} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          onCloseAutoFocus={onCloseAutoFocus}
          data-surface="tablet"
          side="right"
          className="[&>button]:bg-background/85 [&>button]:rounded-full [&>button]:opacity-100 h-[100svh] max-h-[100dvh] w-full max-w-none overflow-hidden border-border bg-background p-0 text-foreground supports-[height:100dvh]:h-[100dvh] sm:w-[min(92vw,54rem)] sm:max-w-none pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]"
        >
          <SheetTitle className="sr-only">{displayContent.name}</SheetTitle>
          <SheetDescription className="sr-only">{displayContent.name}</SheetDescription>
          <DetailBody
            key={exercise.id}
            exercise={exercise}
            relatedExercises={relatedExercises}
            onSelectRelated={onSelectRelated}
            onClose={onClose}
            surfaceMode="tablet"
            onShow3dChange={handleShow3dChange}
            locale={i18n.language}
          />
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={Boolean(exercise)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        data-surface="desktop"
        className="[&>button]:bg-background/85 [&>button]:rounded-full [&>button]:opacity-100 h-[min(90svh,56rem)] max-w-6xl overflow-hidden border-border bg-background p-0 text-foreground supports-[height:100dvh]:h-[min(90dvh,56rem)]"
      >
        <DialogTitle className="sr-only">{displayContent.name}</DialogTitle>
        <DialogDescription className="sr-only">{displayContent.name}</DialogDescription>
        <DetailBody
          key={exercise.id}
          exercise={exercise}
          relatedExercises={relatedExercises}
          onSelectRelated={onSelectRelated}
          onClose={onClose}
          surfaceMode="desktop"
          onShow3dChange={handleShow3dChange}
          locale={i18n.language}
        />
      </DialogContent>
    </Dialog>
  );
}
