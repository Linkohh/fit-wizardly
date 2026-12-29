/**
 * Two panes side by side, lined up with a vertical fold. One column on compact
 * windows and on ordinary web. The same elements stay mounted either way.
 *
 * With two hinges (trifold) the split follows the first; the second pane
 * spans the rest.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useFoldableStore } from '@/stores/useFoldableStore';
import { useContainerRect } from './useContainerRect';
import { useFoldableLayout } from './useFoldableLayout';

export function FoldableSplitPane({ primary, secondary }: { primary: ReactNode; secondary: ReactNode }) {
  const foldable = useFoldableLayout();
  const compact = useFoldableStore((state) => state.windowSizeClass === 'compact');
  const posture = useFoldableStore((state) => state.posture);
  const hinge = useFoldableStore((state) => state.hingeRect);
  const [ref, rect] = useContainerRect(hinge);

  const split = foldable && posture !== 'tabletop' && (!compact || posture === 'book');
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

  return (
    <div ref={ref} style={style}>
      <div className="min-w-0">{primary}</div>
      <div className="min-w-0">{secondary}</div>
    </div>
  );
}
