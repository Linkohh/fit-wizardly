import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';

const INTERACTIVE = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  '[role="button"]',
  '[role="link"]',
  '[role="switch"]',
  '[data-sheet-gesture-ignore="true"]',
].join(',');

const EDGE_WIDTH = 45;
const START_DISTANCE = 10;
const HORIZONTAL_BIAS = 1.6;
const CLOSE_FRACTION = 0.35;
const DEFAULT_WIDTH = 320;

interface Swipe {
  id: number;
  x: number;
  y: number;
  width: number;
  offset: number;
}

export type SheetGestureMode = 'none' | 'right-edge' | 'full-panel';

export function useSheetSwipe(mode: SheetGestureMode, onClose?: () => void) {
  const gesture = useRef<Swipe | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const reset = useCallback(() => {
    gesture.current = null;
    setDragOffset(0);
  }, []);

  useEffect(() => {
    if (mode === 'none') return;
    window.addEventListener('resize', reset);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('resize', reset);
      window.removeEventListener('blur', reset);
    };
  }, [mode, reset]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (mode === 'none' || gesture.current || event.button > 0) return;
    if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return;
    const node = event.currentTarget;
    const rect = node.getBoundingClientRect();
    if (mode === 'right-edge' && event.clientX - rect.left > EDGE_WIDTH) return;
    gesture.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      width: rect.width || DEFAULT_WIDTH,
      offset: 0,
    };
    node.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const swipe = gesture.current;
    if (!swipe || event.pointerId !== swipe.id) return;
    const dx = event.clientX - swipe.x;
    const dy = Math.abs(event.clientY - swipe.y);
    if (!swipe.offset && (dx <= START_DISTANCE || dx <= dy * HORIZONTAL_BIAS)) return;
    swipe.offset = Math.max(0, Math.min(dx, swipe.width));
    setDragOffset(swipe.offset);
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const swipe = gesture.current;
    if (!swipe || event.pointerId !== swipe.id) return;
    reset();
    if (!onClose || swipe.offset <= swipe.width * CLOSE_FRACTION) return;
    // Radix owns the exit animation. Never persist a translated panel in React state.
    event.currentTarget.style.setProperty('--sheet-exit-x', `${swipe.offset}px`);
    onClose();
  }

  function cancel(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerId === gesture.current?.id) reset();
  }

  const style =
    dragOffset > 0
      ? {
          transform: `translateX(${dragOffset}px)`,
          opacity: 1 - (0.4 * dragOffset) / (gesture.current?.width ?? DEFAULT_WIDTH),
          transition: 'none',
        }
      : undefined;

  return {
    dragOffset,
    reset,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
    },
    style,
  };
}
