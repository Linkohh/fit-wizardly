/**
 * Half open like a laptop: what you look at above the fold, what you touch
 * below it, each scrolling on its own. Otherwise the two simply stack, with the
 * same elements mounted.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useFoldableStore } from '@/stores/useFoldableStore';
import { useContainerRect } from './useContainerRect';

export function TabletopSplitView({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  const { t } = useTranslation();
  const posture = useFoldableStore((state) => state.posture);
  const hinge = useFoldableStore((state) => state.hingeRect);
  const [ref, rect] = useContainerRect(hinge);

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

  // Each pane scrolls on its own, so the keyboard has to be able to reach it.
  const region = (label: string) =>
    topPane ? ({ role: 'region', 'aria-label': label, tabIndex: 0 } as const) : {};

  return (
    <div ref={ref} style={container}>
      <div style={topPane} {...region(t('foldable.view_pane', 'Exercise details'))}>{top}</div>
      <div style={bottomPane} {...region(t('foldable.controls_pane', 'Workout controls'))}>{bottom}</div>
    </div>
  );
}
