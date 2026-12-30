import { useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Focus,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { useSpaceKey } from '@/hooks/useSpaceKey';
import { useExercise3DBodyPref } from '../bodyPrefs';
import { localizeMistake, localizeMuscle } from '../localize3D';
import type { MotionExercise, MotionMistake } from '../motionCatalog';
import { ExercisePlayer } from '../vendor/player';

export interface Exercise3DViewerProps {
  motion: MotionExercise;
  baseUrl: string;
  exerciseName: string;
  heroClassName?: string;
  initialMistakeId?: string | null;
  initialMuscleIndex?: number;
  onUnavailable: () => void;
}

const DEFAULT_ACCENT_HEX = '#a855f7';
const HSL_TRIPLET_PATTERN =
  /^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/;

function resolveThemeAccentColor(): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return DEFAULT_ACCENT_HEX;
  }

  const rawPrimary = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue('--primary')
    .trim();

  if (!rawPrimary) {
    return DEFAULT_ACCENT_HEX;
  }

  if (rawPrimary.startsWith('#') || rawPrimary.startsWith('rgb') || rawPrimary.startsWith('hsl')) {
    return rawPrimary;
  }

  const match = HSL_TRIPLET_PATTERN.exec(rawPrimary);
  if (match) {
    return `hsl(${match[1]}, ${match[2]}%, ${match[3]}%)`;
  }

  return DEFAULT_ACCENT_HEX;
}

function findInitialMistake(
  motion: MotionExercise,
  mistakeId: string | null | undefined
): MotionMistake | null {
  if (!mistakeId) return null;
  return motion.mistakes.find((item) => item.id === mistakeId) ?? null;
}

function clampMuscleIndex(motion: MotionExercise, muscleIndex: number | undefined): number {
  if (typeof muscleIndex !== 'number' || !Number.isInteger(muscleIndex)) {
    return 0;
  }
  return muscleIndex >= 0 && muscleIndex <= motion.muscles.length ? muscleIndex : 0;
}

const pillClassName =
  'min-h-11 rounded-full border px-3.5 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export function Exercise3DViewer({
  motion,
  baseUrl,
  exerciseName,
  heroClassName,
  initialMistakeId = null,
  initialMuscleIndex = 0,
  onUnavailable,
}: Exercise3DViewerProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { sex, setSex } = useExercise3DBodyPref();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrubberRef = useRef<HTMLInputElement | null>(null);
  const playerRef = useRef<ExercisePlayer | null>(null);
  const onUnavailableRef = useRef(onUnavailable);
  onUnavailableRef.current = onUnavailable;
  const reducedMotionRef = useRef(prefersReducedMotion);
  reducedMotionRef.current = prefersReducedMotion;

  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(() => !prefersReducedMotion);
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [selectedMuscle, setSelectedMuscle] = useState(() =>
    clampMuscleIndex(motion, initialMuscleIndex)
  );
  const [activeMistake, setActiveMistake] = useState<MotionMistake | null>(() =>
    findInitialMistake(motion, initialMistakeId)
  );
  const [showWrongForm, setShowWrongForm] = useState(true);

  const userWantsPlayRef = useRef(!prefersReducedMotion);
  const isVisibleRef = useRef(true);
  const loadedMotionKeyRef = useRef<string | null>(null);
  const stateRef = useRef({
    speed: 1 as 0.5 | 1,
    selectedMuscle: 0,
    activeMistake: null as MotionMistake | null,
    showWrongForm: true,
  });
  stateRef.current = { speed, selectedMuscle, activeMistake, showWrongForm };

  const maxFrame = Math.max(0, motion.frames - 1);
  const peakFrame = Math.floor(motion.frames / 2);

  const playbackKeyRef = useRef<string | null>(null);

  const syncEffectivePlayback = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;

    const shouldRun = userWantsPlayRef.current && isVisibleRef.current && !document.hidden;
    if (shouldRun) {
      player.play();
    } else {
      player.pause();
    }
  }, []);

  // Create and dispose the single WebGL player instance per baseUrl.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      onUnavailableRef.current();
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);

    let player: ExercisePlayer;
    try {
      player = new ExercisePlayer(canvas, {
        data: baseUrl,
        accent: resolveThemeAccentColor(),
        background: null,
        onFrame: (frame) => {
          // Update range input directly via DOM ref to avoid 30fps React re-renders.
          if (scrubberRef.current) {
            scrubberRef.current.value = String(frame);
          }
        },
        onMuscle: (muscleIndex) => {
          setActiveMistake(null);
          setSelectedMuscle((prev) => {
            const next = prev === muscleIndex ? 0 : muscleIndex;
            playerRef.current?.compare(null);
            playerRef.current?.select(next);
            return next;
          });
        },
      });
    } catch {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      onUnavailableRef.current();
      return;
    }

    playerRef.current = player;

    const themeObserver = new MutationObserver(() => {
      player.setColors(resolveThemeAccentColor(), null);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style', 'data-theme'],
    });

    return () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      themeObserver.disconnect();
      loadedMotionKeyRef.current = null;
      player.dispose();
      if (playerRef.current === player) {
        playerRef.current = null;
      }
    };
  }, [baseUrl]);

  // Pause rendering when scrolled out of view or when the tab is backgrounded.
  useEffect(() => {
    const container = containerRef.current;
    const handleVisibilityChange = () => {
      syncEffectivePlayback();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (container && typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isVisibleRef.current = entry.isIntersecting;
          syncEffectivePlayback();
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(container);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      intersectionObserver?.disconnect();
    };
  }, [syncEffectivePlayback]);

  // Reset per-exercise selection state when switching exercises, or sync incoming deep-link props.
  useEffect(() => {
    const nextMistake = findInitialMistake(motion, initialMistakeId);
    const nextMuscle = nextMistake ? 0 : clampMuscleIndex(motion, initialMuscleIndex);
    setSelectedMuscle(nextMuscle);
    setActiveMistake(nextMistake);
    setShowWrongForm(true);

    // Playback starts over for a new exercise only: a muscle badge or a body
    // change must not undo a pause or slow speed the person chose.
    const playbackKey = `${baseUrl}::${motion.id}`;
    if (playbackKeyRef.current !== playbackKey) {
      playbackKeyRef.current = playbackKey;
      setSpeed(1);
      const autoPlay = !reducedMotionRef.current;
      setIsPlaying(autoPlay);
      userWantsPlayRef.current = autoPlay;
    }

    const player = playerRef.current;
    if (player && loadedMotionKeyRef.current === `${baseUrl}::${motion.id}::${sex}`) {
      if (nextMistake) {
        player.compare(nextMistake, true);
      } else {
        player.compare(null);
        player.select(nextMuscle);
      }
    }
  }, [baseUrl, initialMistakeId, initialMuscleIndex, motion, sex]);

  // Load clip whenever baseUrl, exercise motion, or selected body sex changes.
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    let cancelled = false;
    setIsLoading(true);

    const shares = motion.muscles.map((muscle) => muscle.share);
    player
      .load(motion.id, sex, shares)
      .then((loaded) => {
        if (cancelled || !loaded) return;

        loadedMotionKeyRef.current = `${baseUrl}::${motion.id}::${sex}`;
        const current = stateRef.current;
        player.speed = current.speed;
        if (current.activeMistake) {
          player.compare(current.activeMistake, current.showWrongForm);
        } else if (current.selectedMuscle > 0) {
          player.select(current.selectedMuscle);
        }

        if (reducedMotionRef.current && !userWantsPlayRef.current) {
          const initialFrame = Math.floor(motion.frames / 2);
          player.seek(initialFrame);
          if (scrubberRef.current) {
            scrubberRef.current.value = String(initialFrame);
          }
        }

        syncEffectivePlayback();
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        onUnavailableRef.current();
      });

    return () => {
      cancelled = true;
    };
  }, [baseUrl, motion, sex, syncEffectivePlayback]);

  const handleTogglePlay = () => {
    const next = !isPlaying;
    userWantsPlayRef.current = next;
    setIsPlaying(next);
    syncEffectivePlayback();
  };
  useSpaceKey(handleTogglePlay);

  const handleSpeedToggle = () => {
    const next: 0.5 | 1 = speed === 1 ? 0.5 : 1;
    setSpeed(next);
    if (playerRef.current) {
      playerRef.current.speed = next;
    }
  };

  const handleSeekFrame = (frame: number) => {
    userWantsPlayRef.current = false;
    setIsPlaying(false);
    const clamped = Math.max(0, Math.min(maxFrame, Math.round(frame)));
    if (scrubberRef.current) {
      scrubberRef.current.value = String(clamped);
    }
    const player = playerRef.current;
    if (player) {
      player.pause();
      player.seek(clamped);
    }
  };

  const handleResetCamera = () => {
    playerRef.current?.resetView();
  };

  const handleSelectMuscle = (index: number) => {
    setActiveMistake(null);
    setSelectedMuscle(index);
    const player = playerRef.current;
    if (player) {
      player.compare(null);
      player.select(index);
    }
  };

  const handleSelectMistake = (mistake: MotionMistake | null) => {
    if (!mistake || activeMistake?.id === mistake.id) {
      setActiveMistake(null);
      setShowWrongForm(true);
      playerRef.current?.compare(null);
      playerRef.current?.select(selectedMuscle);
      return;
    }

    setActiveMistake(mistake);
    setShowWrongForm(true);
    playerRef.current?.compare(mistake, true);
  };

  const handleToggleMistakePolarity = (wrong: boolean) => {
    if (!activeMistake) return;
    setShowWrongForm(wrong);
    playerRef.current?.compare(activeMistake, wrong);
  };

  return (
    <div ref={containerRef} data-testid="exercise-3d-viewer" className="flex flex-col">
      <div
        data-vaul-no-drag=""
        className={cn(
          'relative overflow-hidden bg-[radial-gradient(circle_at_50%_25%,hsl(var(--primary)/0.16),transparent_60%),linear-gradient(180deg,hsl(var(--muted)),hsl(var(--background)))]',
          heroClassName
        )}
      >
        <canvas
          ref={canvasRef}
          data-vaul-no-drag=""
          role="img"
          aria-label={t('exerciseGuide.viewer3dAria', { name: exerciseName })}
          className="block h-full w-full touch-none"
        />

        {isLoading ? (
          <div
            role="status"
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-muted/60 backdrop-blur-[2px]"
          >
            <span className="rounded-full border border-border bg-background/85 px-4 py-1.5 text-xs font-medium text-foreground">
              {t('exerciseGuide.loading3d')}
            </span>
          </div>
        ) : null}
      </div>

      <div className="space-y-3 border-b border-border bg-muted/60 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={t(isPlaying ? 'exerciseGuide.pause3d' : 'exerciseGuide.play3d')}
              aria-pressed={!isPlaying}
              className={cn(
                pillClassName,
                'inline-flex items-center gap-1.5 border-border bg-foreground/5 text-foreground hover:bg-foreground/15'
              )}
            >
              {isPlaying ? (
                <Pause aria-hidden="true" className="h-3.5 w-3.5" />
              ) : (
                <Play aria-hidden="true" className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleSpeedToggle}
              aria-label={`${t('exerciseGuide.speed')}: ${speed}×`}
              aria-pressed={speed === 0.5}
              className={cn(
                pillClassName,
                speed === 0.5
                  ? 'border-primary/50 bg-primary/15 text-violet-700 dark:text-violet-300'
                  : 'border-border bg-foreground/5 text-foreground/85 hover:bg-foreground/15'
              )}
            >
              {speed}×
            </button>

            <button
              type="button"
              onClick={() => handleSeekFrame(0)}
              className={cn(
                pillClassName,
                'border-border bg-foreground/5 text-foreground/80 hover:bg-foreground/10 hover:text-foreground'
              )}
            >
              {t('exerciseGuide.start')}
            </button>

            <button
              type="button"
              onClick={() => handleSeekFrame(peakFrame)}
              className={cn(
                pillClassName,
                'border-border bg-foreground/5 text-foreground/80 hover:bg-foreground/10 hover:text-foreground'
              )}
            >
              {t('exerciseGuide.peak')}
            </button>

            <button
              type="button"
              onClick={handleResetCamera}
              aria-label={t('exerciseGuide.resetCamera')}
              className={cn(
                pillClassName,
                'inline-flex items-center gap-1 border-border bg-foreground/5 text-foreground/80 hover:bg-foreground/10 hover:text-foreground'
              )}
            >
              <Focus aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>

          <div
            role="group"
            aria-label={t('exerciseGuide.bodyModelLabel')}
            className="inline-flex rounded-full border border-border bg-muted/60 p-0.5"
          >
            {(['female', 'male'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setSex(option)}
                aria-pressed={sex === option}
                className={cn(
                  'min-h-10 rounded-full px-3 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                  sex === option
                    ? 'bg-foreground/15 text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {t(option === 'female' ? 'exerciseGuide.bodyFemale' : 'exerciseGuide.bodyMale')}
              </button>
            ))}
          </div>
        </div>

        {maxFrame > 0 ? (
          <div data-vaul-no-drag="" className="flex items-center gap-2 px-1">
            <input
              ref={scrubberRef}
              data-vaul-no-drag=""
              type="range"
              min={0}
              max={maxFrame}
              defaultValue={prefersReducedMotion ? peakFrame : 0}
              aria-label={t('exerciseGuide.scrub3d')}
              onChange={(event) => handleSeekFrame(Number(event.currentTarget.value))}
              className="h-11 h-2 w-full cursor-pointer accent-primary"
            />
          </div>
        ) : null}

        {motion.muscles.length > 0 ? (
          <div
            role="group"
            aria-label={t('exerciseGuide.muscles')}
            className="flex flex-wrap gap-1.5"
          >
            <button
              type="button"
              onClick={() => handleSelectMuscle(0)}
              aria-pressed={activeMistake === null && selectedMuscle === 0}
              className={cn(
                pillClassName,
                activeMistake === null && selectedMuscle === 0
                  ? 'border-primary/50 bg-primary/15 text-violet-700 dark:text-violet-300'
                  : 'border-border bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
              )}
            >
              {t('exerciseGuide.allMuscles')}
            </button>
            {motion.muscles.map((muscle, idx) => {
              const muscleIndex = idx + 1;
              const isSelected = activeMistake === null && selectedMuscle === muscleIndex;
              return (
                <button
                  key={muscle.name}
                  type="button"
                  onClick={() => handleSelectMuscle(muscleIndex)}
                  aria-pressed={isSelected}
                  className={cn(
                    pillClassName,
                    isSelected
                      ? 'border-primary/50 bg-primary/15 text-violet-700 dark:text-violet-300'
                      : 'border-border bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
                  )}
                >
                  {localizeMuscle(t, muscle.name)}
                </button>
              );
            })}
          </div>
        ) : null}

        {motion.mistakes.length > 0 ? (
          <div className="space-y-2 pt-0.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {t('exerciseGuide.mistakes')}
              </p>
              {activeMistake ? (
                <div
                  role="group"
                  aria-label={t('exerciseGuide.formCompareLabel')}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleMistakePolarity(true)}
                    aria-pressed={showWrongForm}
                    className={cn(
                      'inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                      showWrongForm
                        ? 'bg-rose-500/30 text-rose-800 dark:text-rose-100'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <AlertTriangle aria-hidden="true" className="h-3 w-3" />
                    {t('exerciseGuide.wrongForm')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleMistakePolarity(false)}
                    aria-pressed={!showWrongForm}
                    className={cn(
                      'inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                      !showWrongForm
                        ? 'bg-emerald-500/30 text-emerald-800 dark:text-emerald-100'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                    {t('exerciseGuide.correctForm')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectMistake(null)}
                    aria-label={t('exerciseGuide.fullBodyView')}
                    className="inline-flex min-h-9 items-center rounded-full px-2 text-xs text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}
            </div>

            <div
              role="group"
              aria-label={t('exerciseGuide.mistakes')}
              className="flex flex-wrap gap-1.5"
            >
              {motion.mistakes.map((mistake) => {
                const isSelected = activeMistake?.id === mistake.id;
                return (
                  <button
                    key={mistake.id}
                    type="button"
                    onClick={() => handleSelectMistake(mistake)}
                    aria-pressed={isSelected}
                    className={cn(
                      pillClassName,
                      isSelected
                        ? showWrongForm
                          ? 'border-rose-400/50 bg-rose-500/25 text-rose-800 dark:text-rose-100'
                          : 'border-emerald-400/50 bg-emerald-500/25 text-emerald-800 dark:text-emerald-100'
                        : 'border-border bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
                    )}
                  >
                    {localizeMistake(t, mistake.label)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default Exercise3DViewer;
