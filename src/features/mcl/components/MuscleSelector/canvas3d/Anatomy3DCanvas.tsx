import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useExercise3DBodyPref } from '@/features/exercise-3d/bodyPrefs';
import { getMuscleById, muscles } from '../../../data/muscles';
import { getSideLabel } from '../../../lib/pairedMuscles';
import type { Muscle, MuscleHighlight, MuscleLayer, ViewType } from '../../../types';
import { createAnatomyScene, type AnatomyScene } from './anatomyScene';
import { createGestureTracker } from './gestures';
import { MapControls, MapHint } from './MapControls';
import { useMapPrefs } from './useMapPrefs';

type ClientPoint = { clientX: number; clientY: number };

export interface Anatomy3DCanvasProps {
  view: ViewType;
  /** Changes whenever a view is asked for, so asking for the current one turns the body back. */
  viewRequest: number;
  layer: MuscleLayer;
  selectedMuscles: string[];
  hoveredMuscle: string | null;
  highlightedMuscles?: MuscleHighlight[];
  disabledMuscles?: string[];
  colorByGroup: boolean;
  enableTouchPreview?: boolean;
  longPressMs?: number;
  /** Shown until the body has loaded. */
  fallback: React.ReactNode;
  onMuscleHover: (muscle: Muscle | null, point?: ClientPoint) => void;
  onTouchMuscleHover?: (muscle: Muscle | null, point?: ClientPoint) => void;
  onMuscleClick: (muscle: Muscle) => void;
  /** The 3D view cannot work: no WebGL, the model failed, or the context was lost. */
  onUnavailable: () => void;
}

const CONTROL =
  'min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors touch-target focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60';

const Anatomy3DCanvas: React.FC<Anatomy3DCanvasProps> = (props) => {
  const { view, viewRequest, layer, selectedMuscles, hoveredMuscle, colorByGroup } = props;
  const { highlightedMuscles, disabledMuscles, fallback } = props;
  const { t } = useTranslation();
  const { sex, setSex } = useExercise3DBodyPref();
  const hostRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<AnatomyScene | null>(null);
  const [ready, setReady] = useState(false);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [resetCount, setResetCount] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [prefs, updatePrefs] = useMapPrefs();
  // Decided once: the hint's line stays for this visit, so the body never jumps.
  const [hasHintRow] = useState(!prefs.hintSeen);

  // Gesture and scene callbacks outlive renders, so they read the latest props from here.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let created: AnatomyScene;
    try {
      created = createAnatomyScene(host, {
        onContextLost: () => latest.current.onUnavailable(),
        onZoomChange: setZoomed,
      });
    } catch {
      latest.current.onUnavailable();
      return;
    }
    setScene(created);
    return () => {
      setScene(null);
      created.dispose();
    };
  }, []);

  // The body on screen, so that a failed switch can stay with it.
  const shownSex = useRef<typeof sex | null>(null);
  useEffect(() => {
    if (!scene) {
      shownSex.current = null;
      return;
    }
    let cancelled = false;
    scene.load(sex).then(
      () => {
        if (cancelled) return;
        shownSex.current = sex;
        setReady(true);
      },
      () => {
        if (cancelled) return;
        if (shownSex.current) setSex(shownSex.current);
        else latest.current.onUnavailable();
      },
    );
    return () => {
      cancelled = true;
    };
  }, [scene, sex, setSex]);

  useEffect(() => {
    scene?.setAppearance({
      layer,
      selected: selectedMuscles,
      hovered: focusedId ?? hoveredMuscle,
      highlights: highlightedMuscles ?? [],
      disabled: disabledMuscles ?? [],
      colorByGroup,
    });
  }, [scene, layer, selectedMuscles, focusedId, hoveredMuscle, highlightedMuscles, disabledMuscles, colorByGroup]);

  useEffect(() => {
    // With the buttons hidden, dragging is the way to turn the body.
    scene?.setDragToTurn(prefs.dragToTurn || !prefs.showButtons);
  }, [scene, prefs.dragToTurn, prefs.showButtons]);

  // A finished tap, drag or wheel turn means the hint has done its job. A page scroll
  // that starts on the body ends in "pointercancel", so it does not count.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !ready || prefs.hintSeen) return;
    const seen = () => updatePrefs({ hintSeen: true });
    host.addEventListener('pointerup', seen);
    host.addEventListener('wheel', seen, { passive: true });
    return () => {
      host.removeEventListener('pointerup', seen);
      host.removeEventListener('wheel', seen);
    };
  }, [ready, prefs.hintSeen, updatePrefs]);

  useEffect(() => {
    scene?.setView(view);
  }, [scene, view, viewRequest, resetCount]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !scene) return;
    let hovered: string | null = null;
    const muscleAt = ({ clientX, clientY }: ClientPoint) => {
      const id = scene.pick(clientX, clientY);
      return id ? getMuscleById(id) : undefined;
    };
    const gestures = createGestureTracker({
      preview: latest.current.enableTouchPreview ?? false,
      longPressMs: latest.current.longPressMs ?? 380,
      onTap: (point) => {
        const muscle = muscleAt(point);
        if (muscle) latest.current.onMuscleClick(muscle);
      },
      onPreview: (point) => {
        // A finger that is previewing names muscles; it must not turn the body.
        scene.setRotationEnabled(!point);
        latest.current.onTouchMuscleHover?.((point && muscleAt(point)) || null, point ?? undefined);
      },
    });
    const clearHover = () => {
      if (hovered === null) return;
      hovered = null;
      latest.current.onMuscleHover(null);
    };
    const down = (event: PointerEvent) => {
      clearHover();
      gestures.down(event);
    };
    const move = (event: PointerEvent) => {
      gestures.move(event);
      if (event.pointerType === 'touch' || event.buttons) return;
      const muscle = muscleAt(event);
      host.style.cursor = muscle ? 'pointer' : 'grab';
      if (!muscle) clearHover();
      else if (muscle.id !== hovered) {
        hovered = muscle.id;
        latest.current.onMuscleHover(muscle, event);
      }
    };
    const up = (event: PointerEvent) => gestures.up(event);
    const cancel = (event: PointerEvent) => gestures.cancel(event);
    const holdStill = (event: TouchEvent) => {
      if (gestures.previewing() && event.cancelable) event.preventDefault();
    };
    const noMenu = (event: Event) => event.preventDefault();

    host.addEventListener('pointerdown', down);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', cancel);
    host.addEventListener('pointerleave', clearHover);
    host.addEventListener('touchmove', holdStill, { passive: false });
    host.addEventListener('contextmenu', noMenu);
    return () => {
      gestures.dispose();
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', cancel);
      host.removeEventListener('pointerleave', clearHover);
      host.removeEventListener('touchmove', holdStill);
      host.removeEventListener('contextmenu', noMenu);
    };
  }, [scene]);

  // The same muscles the 2D diagram lets a keyboard reach: this view, this layer.
  const reachable = useMemo(
    () => muscles.filter((m) => m.views.includes(view) && (m.layer ?? 'surface') === layer),
    [view, layer],
  );

  const press = useCallback(
    (muscle: Muscle) => {
      if (!latest.current.disabledMuscles?.includes(muscle.id)) latest.current.onMuscleClick(muscle);
    },
    [],
  );

  const labelFor = (muscle: Muscle) => {
    const name = view === 'side' ? getSideLabel(muscle.name) : muscle.name;
    const highlight = highlightedMuscles?.filter((h) => h.muscleId === muscle.id).pop();
    const off = disabledMuscles?.includes(muscle.id) ? ' (disabled)' : '';
    return `${name}${off}${highlight ? ` - ${highlight.label || highlight.type}` : ''}`;
  };

  const bodyToggle = (
    <div
      role="group"
      aria-label={t('exerciseGuide.bodyModelLabel')}
      className="inline-flex gap-1 rounded-xl surface-premium surface-premium-stroke p-1"
    >
      {(['female', 'male'] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={sex === option}
          onClick={() => setSex(option)}
          className={`${CONTROL} ${sex === option ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
        >
          {t(option === 'female' ? 'exerciseGuide.bodyFemale' : 'exerciseGuide.bodyMale')}
        </button>
      ))}
    </div>
  );

  return (
    <div className="absolute inset-0 flex flex-col" data-testid="anatomy-3d">
      {ready && hasHintRow && <MapHint seen={prefs.hintSeen} onDismiss={() => updatePrefs({ hintSeen: true })} />}
      <div className="relative min-h-0 flex-1">
        {!ready && <div className="absolute inset-0 flex items-center justify-center p-2 sm:p-4">{fallback}</div>}

        <div
          ref={hostRef}
          className={`absolute inset-0 select-none [-webkit-touch-callout:none] ${ready ? '' : 'invisible'}`}
          data-testid="anatomy-3d-stage"
          data-click-feedback="off"
          data-interaction-feedback="explicit"
        />

        {ready && (
          <>
            <div className="sr-only">
              {reachable.map((muscle) => (
                <button
                  key={muscle.id}
                  type="button"
                  data-muscle-id={muscle.id}
                  aria-label={labelFor(muscle)}
                  aria-pressed={selectedMuscles.includes(muscle.id)}
                  aria-disabled={disabledMuscles?.includes(muscle.id) ?? false}
                  data-interaction-feedback="explicit"
                  onClick={() => press(muscle)}
                  onFocus={() => setFocusedId(muscle.id)}
                  onBlur={() => setFocusedId(null)}
                >
                  {labelFor(muscle)}
                </button>
              ))}
            </div>

            {prefs.showButtons && <div className="absolute left-2 top-2">{bodyToggle}</div>}

            <MapControls
              prefs={prefs}
              onPrefs={updatePrefs}
              zoomed={zoomed}
              onZoom={(factor) => scene?.zoomBy(factor)}
              onMove={(fraction) => scene?.moveBy(fraction)}
              onTurn={(radians) => scene?.turnBy(radians)}
              onReset={() => setResetCount((count) => count + 1)}
              bodyToggle={bodyToggle}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default Anatomy3DCanvas;
