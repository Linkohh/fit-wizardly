/**
 * Two panes side by side, lined up with a vertical fold. One column on compact
 * windows and on ordinary web. The same elements stay mounted either way.
 *
 * With two hinges (trifold) the split follows the first; the second pane
 * spans the rest. `bookOnly` keeps a reading page in one column unless the
 * device is half open like a book. `resizable` adds a divider to drag on a flat
 * large screen, remembered under that name.
 */
import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { getNativePlatform } from '@/lib/platform';
import { useFoldableStore } from '@/stores/useFoldableStore';
import { useContainerRect } from './useContainerRect';
import { useFoldableLayout } from './useFoldableLayout';

interface FoldableSplitPaneProps {
  primary: ReactNode;
  secondary: ReactNode;
  bookOnly?: boolean;
  className?: string;
  resizable?: string;
}

// The first pane's share of the width, in percent.
const SHARE_MIN = 30;
const SHARE_MAX = 70;
const SHARE_STEP = 5;
const clampShare = (share: number) => Math.min(SHARE_MAX, Math.max(SHARE_MIN, Math.round(share)));
const shareKey = (name: string) => `fitwizard-split-${name}`;

function savedShare(name: string | undefined): number | null {
  try {
    const saved = name ? Number(localStorage.getItem(shareKey(name)) ?? NaN) : NaN;
    return Number.isFinite(saved) ? clampShare(saved) : null;
  } catch {
    return null;
  }
}

export function FoldableSplitPane({ primary, secondary, bookOnly = false, className, resizable }: FoldableSplitPaneProps) {
  const { t } = useTranslation();
  // Null until the user moves the divider: the fold or the middle decides.
  const [chosen, setChosen] = useState(() => savedShare(resizable));
  const foldable = useFoldableLayout();
  const compact = useFoldableStore((state) => state.windowSizeClass === 'compact');
  const posture = useFoldableStore((state) => state.posture);
  const hinge = useFoldableStore((state) => state.hingeRect);
  const [ref, rect] = useContainerRect(hinge);

  const split = bookOnly
    ? posture === 'book'
    : foldable && posture !== 'tabletop' && (!compact || posture === 'book');
  let style: CSSProperties | undefined;

  if (split) {
    style = { display: 'grid', alignItems: 'start', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', columnGap: '1.5rem' };

    if (hinge && rect && hinge.height > hinge.width) {
      const gap = Math.max(12, hinge.width);
      const start = hinge.x + hinge.width / 2 - gap / 2 - rect.left;

      if (start > 0 && start + gap < rect.width) {
        style = {
          ...style,
          '--pane-split-start': `${start}px`,
          '--pane-hinge-size': `${gap}px`,
          gridTemplateColumns: 'var(--pane-split-start) minmax(0, 1fr)',
          columnGap: 'var(--pane-hinge-size)',
        } as CSSProperties;
      }
    }
  }

  // Only on a flat screen: half open, the fold is where the panes divide.
  const canResize =
    Boolean(resizable) && split && posture === 'flat' && !compact && getNativePlatform() !== 'ios';
  let handleLeft = '50%';
  let share = 50;

  if (canResize) {
    const lined = style as CSSProperties & { '--pane-split-start'?: string };
    const start = lined['--pane-split-start'];
    if (chosen !== null) {
      share = chosen;
      style = { ...style, gridTemplateColumns: `minmax(0, ${chosen}fr) minmax(0, ${100 - chosen}fr)`, columnGap: '1.5rem' };
      handleLeft = `calc((100% - 1.5rem) * ${chosen / 100} + 0.75rem)`;
    } else if (start && rect) {
      share = clampShare((parseFloat(start) / rect.width) * 100);
      handleLeft = 'calc(var(--pane-split-start) + var(--pane-hinge-size) / 2)';
    }
    style = { ...style, position: 'relative' };
  }

  const resize = (next: number | null) => {
    const value = next === null ? null : clampShare(next);
    setChosen(value);
    try {
      if (value === null) localStorage.removeItem(shareKey(resizable!));
      else localStorage.setItem(shareKey(resizable!), String(value));
    } catch {
      // Storage blocked: the size lasts until the screen is left.
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowLeft' ? -SHARE_STEP : event.key === 'ArrowRight' ? SHARE_STEP : 0;
    if (!step) return;
    event.preventDefault();
    resize(share + step);
  };
  const onDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const bounds = event.currentTarget.parentElement!.getBoundingClientRect();
    resize(((event.clientX - bounds.left) / bounds.width) * 100);
  };

  return (
    <div ref={ref} style={style} className={className}>
      <div className="min-w-0">{primary}</div>
      <div className="min-w-0">{secondary}</div>
      {canResize && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t('foldable.resize', 'Resize panels')}
          aria-valuemin={SHARE_MIN}
          aria-valuemax={SHARE_MAX}
          aria-valuenow={share}
          tabIndex={0}
          style={{ left: handleLeft }}
          className="group absolute inset-y-0 z-10 flex w-4 -translate-x-1/2 cursor-col-resize touch-none justify-center focus-visible:outline-none"
          onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={onDrag}
          onDoubleClick={() => resize(null)}
          onKeyDown={onKeyDown}
        >
          <span className="h-full w-1 rounded-full bg-border/70 transition-colors group-hover:bg-primary group-focus-visible:bg-primary" />
        </div>
      )}
    </div>
  );
}
