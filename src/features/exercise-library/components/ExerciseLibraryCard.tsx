import { memo, useCallback, useRef } from 'react';
import { Box, Copy, Eye, Heart } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { RightClickMenu } from '@/components/common/RightClickMenu';
import { Badge } from '@/components/ui/badge';
import { resolveExercise3DMotionId } from '@/features/exercise-3d/motionMap';
import { useHaptics } from '@/hooks/useHaptics';
import { usePreferencesStore } from '@/hooks/useUserPreferences';
import { useInteractionStore } from '@/hooks/useExerciseInteraction';
import { copyText } from '@/lib/copyText';
import { isExercise3DEnabled } from '@/lib/featureFlags';
import { cn } from '@/lib/utils';
import { resolveExerciseLibraryDisplayContent } from '../display';
import type { ExerciseLibraryRecord } from '../types';
import { ExerciseLibraryMedia } from './ExerciseLibraryMedia';

const STAGGER_GROUP = 12;

interface ExerciseLibraryCardProps {
  exercise: ExerciseLibraryRecord;
  onSelect: (exercise: ExerciseLibraryRecord, trigger: HTMLElement) => void;
  index: number;
  /** A compact row instead of a tile. */
  layout?: 'grid' | 'list';
}

export const ExerciseLibraryCard = memo(function ExerciseLibraryCard({
  exercise,
  onSelect,
  index,
  layout = 'grid',
}: ExerciseLibraryCardProps) {
  const list = layout === 'list';
  const { t, i18n } = useTranslation();
  const prefersReducedMotion = useReducedMotion();
  const haptics = useHaptics();
  // Selectors, not the whole store: toggling one favorite re-renders only that card.
  const favorite = usePreferencesStore((state) => state.favorites.includes(exercise.id));
  const toggleFavorite = usePreferencesStore((state) => state.toggleFavorite);
  const displayContent = resolveExerciseLibraryDisplayContent(
    exercise,
    i18n.language
  );
  const has3dGuide =
    isExercise3DEnabled() && resolveExercise3DMotionId(exercise) !== null;

  const cardRef = useRef<HTMLElement>(null);
  const select = useCallback((card: HTMLElement) => {
    // Read at click time: no per-card subscription, timer or listener.
    useInteractionStore.getState().trackView(exercise.id);
    haptics.impact('light');
    onSelect(exercise, card);
  }, [exercise, haptics, onSelect]);

  const handleSelect = useCallback(
    (event: React.SyntheticEvent<HTMLElement>) => select(event.currentTarget),
    [select]
  );

  const handleFavoriteToggle = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      await haptics.selection();
      toggleFavorite(exercise.id);
    },
    [exercise.id, haptics, toggleFavorite]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      handleSelect(event);
    },
    [handleSelect]
  );

  const favoriteButton = (
    <button
      type="button"
      onClick={handleFavoriteToggle}
      className={cn(
        'inline-flex h-11 w-11 items-center justify-center rounded-full border border-border/40 bg-background/90 text-muted-foreground backdrop-blur-md transition dark:border-white/20 dark:bg-black/70 dark:text-white/80',
        favorite && 'border-rose-300/35 text-rose-300'
      )}
      aria-label={favorite ? t('exercises.library.card.favorite_remove') : t('exercises.library.card.favorite_add')}
    >
      <Heart className={cn('h-5 w-5', favorite && 'fill-current')} />
    </button>
  );

  const menu = [
    { label: t('menu.open'), icon: Eye, run: () => cardRef.current && select(cardRef.current) },
    {
      label: favorite ? t('exercises.library.card.favorite_remove') : t('exercises.library.card.favorite_add'),
      icon: Heart,
      run: () => toggleFavorite(exercise.id),
    },
    {
      label: t('menu.copy_name'),
      icon: Copy,
      run: () => void copyText(displayContent.name, t('menu.copied'), t('menu.copy_failed')),
    },
  ];

  return (
    <RightClickMenu actions={menu}>
    <motion.article
      ref={cardRef}
      data-click-feedback="on"
      initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 12 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: {
          duration: prefersReducedMotion ? 0 : 0.28,
          // Stagger within a page only; later pages must not wait seconds to appear.
          delay: prefersReducedMotion ? 0 : (index % STAGGER_GROUP) * 0.02,
          ease: 'easeOut',
        },
      }}
      whileHover={prefersReducedMotion ? undefined : { y: -4 }}
      className="group h-full cursor-pointer"
      onClick={handleSelect}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={t('exercises.library.card.open', { name: displayContent.name })}
    >
      {list ? (
        <div className="relative flex h-full items-stretch overflow-hidden rounded-2xl border border-border/40 bg-card dark:border-white/10">
          {/* A thumbnail: too small for the picture's label. */}
          <div className="relative h-20 w-24 shrink-0 overflow-hidden border-r border-border/30 dark:border-white/10 [&_span.absolute]:hidden [&_div.bottom-3]:hidden">
            <ExerciseLibraryMedia exercise={exercise} className="!h-full !min-h-0 w-full" compact />
          </div>
          <div className="min-w-0 flex-1 self-center px-3 py-3">
            <h3 className="truncate text-base font-bold text-foreground group-hover:text-primary">
              {displayContent.name}
            </h3>
            <p className="truncate text-sm text-muted-foreground">
              {[exercise.primaryMuscles[0], exercise.equipment[0], exercise.category.name].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="flex items-center pr-2">{favoriteButton}</div>
        </div>
      ) : (
        <div className="relative flex h-full min-h-[312px] flex-col overflow-hidden rounded-[28px] border border-border/40 bg-card shadow-lg dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(17,10,27,0.96),rgba(25,13,32,0.96))] dark:shadow-[0_18px_60px_rgba(5,4,10,0.35)] sm:min-h-[328px]">
          <div className="pointer-events-none absolute inset-0 rounded-[28px] bg-[radial-gradient(circle_at_top,rgba(168,85,247,0.06),transparent_35%)] dark:bg-[radial-gradient(circle_at_top,rgba(168,85,247,0.14),transparent_35%),linear-gradient(180deg,transparent,rgba(255,255,255,0.02))]" />

          <div className="relative h-48 border-b border-border/30 dark:border-white/10 sm:h-56">
            <ExerciseLibraryMedia exercise={exercise} className="h-full w-full" />

            <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
              <Badge
                variant="outline"
                className="rounded-full border-border/40 bg-background/90 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-foreground backdrop-blur-md dark:border-white/20 dark:bg-black/70 dark:text-white"
              >
                {exercise.category.name}
              </Badge>

              {favoriteButton}
            </div>

            <div className="absolute inset-x-4 bottom-4 flex flex-wrap gap-2 book:right-36">
              {exercise.primaryMuscles[0] ? (
                <Badge className="rounded-full border border-white/20 bg-black/70 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-white">
                  {exercise.primaryMuscles[0]}
                </Badge>
              ) : null}
              {has3dGuide ? (
                <Badge
                  data-testid="exercise-card-3d-badge"
                  className="inline-flex items-center gap-1 rounded-full border border-violet-300/35 bg-black/75 px-2.5 py-1 text-[11px] uppercase tracking-[0.18em] text-violet-100 backdrop-blur-md"
                >
                  <Box aria-hidden="true" className="h-3 w-3" />
                  {t('exerciseGuide.tab3d')}
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="relative flex flex-1 flex-col gap-4 p-5">
            <div className="space-y-2">
              <h3 className="line-clamp-2 text-[1.2rem] font-extrabold leading-[1.15] text-foreground transition-colors group-hover:text-primary">
                {displayContent.name}
              </h3>
              <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                {displayContent.description || t('exercises.library.card.fallback_description')}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {exercise.equipment.slice(0, 2).map((item, index) => (
                <span
                  key={`${item}-${index}`}
                  className="inline-flex items-center rounded-full border border-border/30 bg-muted/50 px-3 py-1.5 text-foreground/75 dark:border-white/12 dark:bg-white/6 dark:text-white/75"
                >
                  {item}
                </span>
              ))}
              {exercise.secondaryMuscles[0] ? (
                <span className="inline-flex items-center rounded-full border border-border/30 bg-muted/50 px-3 py-1.5 text-muted-foreground dark:border-white/12 dark:bg-white/6 dark:text-white/55">
                  + {exercise.secondaryMuscles[0]}
                </span>
              ) : null}
            </div>

            <div className="mt-auto flex items-center justify-end border-t border-border/30 pt-4 text-[11px] uppercase tracking-[0.18em] text-muted-foreground dark:border-white/10">
              <span>{t('exercises.library.card.open_details')}</span>
            </div>
          </div>
        </div>
      )}
    </motion.article>
    </RightClickMenu>
  );
});
