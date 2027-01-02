import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  HelpCircle,
  Minus,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import type { MapPrefs } from './useMapPrefs';

const SURFACE = 'surface-premium surface-premium-stroke rounded-xl';
const ICON_BUTTON = `${SURFACE} flex h-11 w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60`;

const ZOOM_IN = 0.75;
const MOVE_STEP = 0.35;
const TURN_STEP = Math.PI / 4;

interface IconButtonProps {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
}

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps & React.ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ label, icon: Icon, ...props }, ref) => (
    <button ref={ref} type="button" aria-label={label} title={label} className={ICON_BUTTON} {...props}>
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  ),
);
IconButton.displayName = 'IconButton';

export interface MapControlsProps {
  prefs: MapPrefs;
  onPrefs: (patch: Partial<MapPrefs>) => void;
  zoomed: boolean;
  onZoom: (factor: number) => void;
  onMove: (fraction: number) => void;
  onTurn: (radians: number) => void;
  onReset: () => void;
  /** Female / male switch, shown in the options while the buttons are hidden. */
  bodyToggle: React.ReactNode;
}

/**
 * Buttons around the edges of the 3D body, for anyone who would rather not drag or
 * pinch. Zoom, reset and help are there to start with; the rest appear when wanted,
 * and everything but help can be hidden to give the body the whole map.
 */
export function MapControls({ prefs, onPrefs, zoomed, onZoom, onMove, onTurn, onReset, bodyToggle }: MapControlsProps) {
  const { t } = useTranslation();
  const [helpOpen, setHelpOpen] = useState(false);
  // Any button press means the person has found their way around.
  const used = (action: () => void) => () => {
    action();
    if (!prefs.hintSeen) onPrefs({ hintSeen: true });
  };

  const { showButtons } = prefs;
  const switches = [
    { key: 'showButtons' as const, label: t('wizard.anatomy.show_buttons', 'Show buttons') },
    // Without buttons, dragging is how the body turns, so these two have nothing to do.
    ...(showButtons
      ? [
          { key: 'dragToTurn' as const, label: t('wizard.anatomy.drag_to_turn', 'Drag to turn') },
          { key: 'turnButtons' as const, label: t('wizard.anatomy.turn_buttons', 'Turn buttons') },
        ]
      : []),
  ];

  return (
    <>
      <div className="absolute right-2 top-2 flex gap-1">
        <Popover open={helpOpen} onOpenChange={setHelpOpen}>
          <PopoverTrigger asChild>
            <IconButton
              label={t('wizard.anatomy.controls_help', 'Move and zoom options')}
              icon={HelpCircle}
              onClick={() => {}}
            />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="max-h-[var(--radix-popover-content-available-height)] w-64 space-y-3 overflow-y-auto text-sm"
          >
            <p className="text-muted-foreground">
              {t('wizard.anatomy.gesture_hint', 'Drag to turn · Pinch or scroll to zoom · Tap to pick')}
            </p>
            {switches.map(({ key, label }) => (
              <label key={key} className="flex min-h-11 items-center justify-between gap-3 font-medium">
                {label}
                <Switch
                  aria-label={label}
                  checked={prefs[key]}
                  onCheckedChange={(checked) => onPrefs({ [key]: checked, hintSeen: true })}
                />
              </label>
            ))}
            {!showButtons && (
              <>
                {bodyToggle}
                <button
                  type="button"
                  onClick={used(onReset)}
                  className={`${SURFACE} flex min-h-11 w-full items-center justify-center gap-2 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60`}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {t('wizard.anatomy.reset_view', 'Reset view')}
                </button>
              </>
            )}
          </PopoverContent>
        </Popover>
        {showButtons && (
          <IconButton label={t('wizard.anatomy.reset_view', 'Reset view')} icon={RotateCcw} onClick={used(onReset)} />
        )}
      </div>

      {showButtons && (
        <div className="absolute bottom-2 right-2 flex flex-col gap-1">
          {zoomed && (
            <>
              <IconButton label={t('wizard.anatomy.move_up', 'Move up')} icon={ChevronUp} onClick={used(() => onMove(MOVE_STEP))} />
              <IconButton label={t('wizard.anatomy.move_down', 'Move down')} icon={ChevronDown} onClick={used(() => onMove(-MOVE_STEP))} />
            </>
        )}
          <IconButton label={t('wizard.anatomy.zoom_in', 'Zoom in')} icon={Plus} onClick={used(() => onZoom(ZOOM_IN))} />
          <IconButton label={t('wizard.anatomy.zoom_out', 'Zoom out')} icon={Minus} onClick={used(() => onZoom(1 / ZOOM_IN))} />
        </div>
      )}

      {showButtons && prefs.turnButtons && (
        <div className="absolute bottom-2 left-2 flex gap-1">
          <IconButton label={t('wizard.anatomy.turn_left', 'Turn left')} icon={ChevronLeft} onClick={used(() => onTurn(TURN_STEP))} />
          <IconButton label={t('wizard.anatomy.turn_right', 'Turn right')} icon={ChevronRight} onClick={used(() => onTurn(-TURN_STEP))} />
        </div>
      )}
    </>
  );
}

/**
 * One line above the body, until it has been used once. It keeps its space while the
 * page is open, so nothing moves when it goes.
 */
export function MapHint({ seen, onDismiss }: { seen: boolean; onDismiss: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      className="flex shrink-0 items-center justify-center gap-1 px-2 text-center text-xs leading-snug text-muted-foreground"
      style={{ visibility: seen ? 'hidden' : 'visible' }}
    >
      <span>{t('wizard.anatomy.gesture_hint', 'Drag to turn · Pinch or scroll to zoom · Tap to pick')}</span>
      <button
        type="button"
        aria-label={t('wizard.anatomy.got_it', 'Got it')}
        onClick={onDismiss}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
