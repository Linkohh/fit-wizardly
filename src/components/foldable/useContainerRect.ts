import { useCallback, useLayoutEffect, useState } from 'react';

export interface ContainerRect {
  left: number;
  top: number;
  width: number;
}

/**
 * Where the element is on the screen, which is where the hinge is measured.
 * Uses offsets rather than getBoundingClientRect(), which includes the page
 * transition's transforms, and then takes off what has been scrolled.
 */
function measureLayout(element: HTMLElement): ContainerRect {
  let left = 0;
  let top = 0;
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) {
    left += node.offsetLeft;
    top += node.offsetTop;
  }
  // Nothing above a fixed element, such as a dialog, scrolls it.
  for (let node = element; node.parentElement && getComputedStyle(node).position !== 'fixed'; node = node.parentElement) {
    left -= node.parentElement.scrollLeft;
    top -= node.parentElement.scrollTop;
  }
  return { left, top, width: element.offsetWidth };
}

/**
 * Measured again when the element resizes, when the window does, and when
 * `trigger` changes (the hinge moved). With `followScroll`, also on scrolling,
 * for layouts that depend on how far down the screen the element is.
 */
export function useContainerRect(trigger: unknown, followScroll = false) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [rect, setRect] = useState<ContainerRect | null>(null);
  const ref = useCallback((node: HTMLElement | null) => setElement(node), []);

  useLayoutEffect(() => {
    if (!element) return;
    const measure = () => {
      const next = measureLayout(element);
      setRect((last) =>
        last && last.left === next.left && last.top === next.top && last.width === next.width ? last : next,
      );
    };
    measure();
    // The navigation shell makes room after this runs, which can move the
    // element without resizing it.
    const settled = window.setTimeout(measure, 300);
    window.addEventListener('resize', measure);
    if (followScroll) window.addEventListener('scroll', measure, { capture: true, passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => {
      window.clearTimeout(settled);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, { capture: true });
      observer?.disconnect();
    };
  }, [element, trigger, followScroll]);

  return [ref, rect] as const;
}
