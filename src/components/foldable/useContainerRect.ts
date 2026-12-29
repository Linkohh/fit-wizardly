import { useCallback, useLayoutEffect, useState } from 'react';

export interface ContainerRect {
  left: number;
  top: number;
  width: number;
}

/**
 * Where layout puts the element in the page. Uses offsets rather than
 * getBoundingClientRect(), which includes the page transition's transforms.
 */
function measureLayout(element: HTMLElement): ContainerRect {
  let left = 0;
  let top = 0;
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) {
    left += node.offsetLeft;
    top += node.offsetTop;
  }
  return { left, top, width: element.offsetWidth };
}

/**
 * Measured again when the element resizes, when the window does, and when
 * `trigger` changes (the hinge moved).
 */
export function useContainerRect(trigger: unknown) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [rect, setRect] = useState<ContainerRect | null>(null);
  const ref = useCallback((node: HTMLElement | null) => setElement(node), []);

  useLayoutEffect(() => {
    if (!element) return;
    const measure = () => setRect(measureLayout(element));
    measure();
    // The navigation shell makes room after this runs, which can move the
    // element without resizing it.
    const settled = window.setTimeout(measure, 300);
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => {
      window.clearTimeout(settled);
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [element, trigger]);

  return [ref, rect] as const;
}
