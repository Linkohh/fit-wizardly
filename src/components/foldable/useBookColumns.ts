/**
 * For a two-column grid: half open like a book, its gap goes on the fold, even
 * when a side rail leaves the grid off centre. Otherwise the grid's own columns apply.
 */
import type { CSSProperties } from 'react';
import { useFoldableStore } from '@/stores/useFoldableStore';
import { useContainerRect } from './useContainerRect';

export function useBookColumns() {
  const posture = useFoldableStore((state) => state.posture);
  const hinge = useFoldableStore((state) => state.hingeRect);
  const [ref, rect] = useContainerRect(hinge);
  let style: CSSProperties | undefined;

  if (posture === 'book' && hinge && rect && hinge.height > hinge.width) {
    const gap = Math.max(16, hinge.width);
    const start = hinge.x + hinge.width / 2 - gap / 2 - rect.left;

    if (start > 0 && start + gap < rect.width) {
      style = { gridTemplateColumns: `${start}px minmax(0, 1fr)`, columnGap: gap };
    }
  }

  return [ref, style] as const;
}
