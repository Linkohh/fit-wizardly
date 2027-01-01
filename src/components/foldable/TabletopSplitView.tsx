/**
 * Half open like a laptop: what you look at above the fold, what you touch
 * below it, each scrolling on its own. With `book`, half open like a book puts
 * them on the two pages instead. Otherwise the two simply stack, with the same
 * elements mounted.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useFoldableStore } from '@/stores/useFoldableStore';
import { useContainerRect } from './useContainerRect';

interface TabletopSplitViewProps {
  top: ReactNode;
  bottom: ReactNode;
  /** Also split side by side when the fold is upright and half open. */
  book?: boolean;
  topLabel?: string;
  bottomLabel?: string;
}

export function TabletopSplitView({ top, bottom, book = false, topLabel, bottomLabel }: TabletopSplitViewProps) {
  const { t } = useTranslation();
  const posture = useFoldableStore((state) => state.posture);
  const hinge = useFoldableStore((state) => state.hingeRect);
  // Laptop position splits by height, so it has to know where scrolling left the element.
  const [ref, rect] = useContainerRect(hinge, posture === 'tabletop');

  let container: CSSProperties | undefined;
  let topPane: CSSProperties | undefined;
  let bottomPane: CSSProperties | undefined;

  if (posture === 'tabletop' && hinge && rect) {
    const split = hinge.y - rect.top;

    if (split > 0) {
      container = {
        '--pane-split-top': `${split}px`,
        '--pane-hinge-height': `${Math.max(12, hinge.height)}px`,
        display: 'flex',
        flexDirection: 'column',
        rowGap: 'var(--pane-hinge-height)',
        // dvh shrinks with the keyboard, so the lower deck stays reachable.
        height: `calc(100dvh - ${rect.top}px)`,
      } as CSSProperties;
      topPane = { height: 'var(--pane-split-top)', flexShrink: 0, overflowY: 'auto' };
      // The padding clears the rest timer. It belongs inside this pane: padding
      // below the split would let the whole page scroll off the hinge.
      bottomPane = { flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: '8rem' };
    }
  }

  if (book && posture === 'book' && hinge && rect && hinge.height > hinge.width) {
    const gap = Math.max(12, hinge.width);
    const start = hinge.x + hinge.width / 2 - gap / 2 - rect.left;

    if (start > 0 && start + gap < rect.width) {
      container = {
        '--pane-split-start': `${start}px`,
        '--pane-hinge-size': `${gap}px`,
        display: 'grid',
        gridTemplateColumns: 'var(--pane-split-start) minmax(0, 1fr)',
        gridTemplateRows: 'minmax(0, 1fr)',
        columnGap: 'var(--pane-hinge-size)',
        height: `calc(100dvh - ${rect.top}px)`,
      } as CSSProperties;
      topPane = { minHeight: 0, overflowY: 'auto' };
      bottomPane = { minHeight: 0, overflowY: 'auto' };
    }
  }

  // Each pane scrolls on its own, so the keyboard has to be able to reach it.
  const region = (label: string) =>
    topPane ? ({ role: 'region', 'aria-label': label, tabIndex: 0 } as const) : {};

  return (
    <div ref={ref} style={container}>
      <div style={topPane} {...region(topLabel ?? t('foldable.view_pane', 'Exercise details'))}>{top}</div>
      <div style={bottomPane} {...region(bottomLabel ?? t('foldable.controls_pane', 'Workout controls'))}>{bottom}</div>
    </div>
  );
}
