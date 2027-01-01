/**
 * Press and slide across a row or column of links, with a glass drop under the
 * finger. Shared by the navigation rail and the header links, which differ only
 * in direction and in how they measure their slots.
 *
 * Everything that follows the finger is a MotionValue, so moving it never
 * re-renders React. State changes only when another slot is previewed.
 */
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useMotionPreferences } from '@/hooks/use-motion-preferences';
import { useHaptics } from '@/hooks/useHaptics';
import { useInteractionFeedback } from '@/hooks/useInteractionFeedback';
import {
  cancelNavRailGesture,
  computeDropletNudgeX,
  computeDropletStretch,
  createNavRailGestureState,
  createUniformNavRailMetrics,
  endNavRailGesture,
  fractionalIndexAt,
  interpolateCenterY,
  moveNavRailGesture,
  startNavRailGesture,
  type NavRailGestureState,
  type NavRailSlotMetrics,
} from './liquidGlassNavModel';

/** Slot centres along the slide, and each slot's length in that direction. */
export interface GlideMeasurement {
  metrics: NavRailSlotMetrics;
  sizes: readonly number[];
}

interface GlideSelectionOptions {
  /** The direction the finger slides. */
  axis: 'x' | 'y';
  count: number;
  /** The current page's slot, or -1 when it is not listed. */
  selectedIndex: number;
  /** Anything else that moves the slots. */
  layoutKey: string;
  measure: (list: HTMLElement) => GlideMeasurement;
  /** Moves the drop off the slot centre, along the slide. */
  dropOffset?: (list: HTMLElement) => number;
  onCommit: (index: number) => void;
}

/** A finger that rests lets the stretched drop spring back. */
const STILL_AFTER_MS = 80;
/** How long to wait for the click that follows a handled press. A slow phone takes a while. */
const CLICK_GUARD_MS = 350;
/** Less than this is a tap's wobble, not a drag. */
const DRAG_PX = 12;
/** A short screen scrolls the list when the finger nears its top or bottom. */
const EDGE_PX = 28;
const EDGE_STEP_PX = 8;

export function useGlideSelection({
  axis,
  count,
  selectedIndex,
  layoutKey,
  measure: measureSlots,
  dropOffset,
  onCommit,
}: GlideSelectionOptions) {
  const { shouldReduceMotion: still } = useMotionPreferences();
  const { selection } = useHaptics();
  const { emit, hapticsEnabled } = useInteractionFeedback();
  const filterId = `liquid-lens-${useId().replace(/[^\w-]/g, '')}`;
  const vertical = axis === 'y';

  const listRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef(measureSlots);
  const gestureRef = useRef<NavRailGestureState | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const clickTimerRef = useRef<number | undefined>(undefined);
  const stillTimerRef = useRef<number | undefined>(undefined);
  const placedRef = useRef(false);
  const pressedYRef = useRef(0);

  useLayoutEffect(() => {
    measureRef.current = measureSlots;
  });

  const [slide, setSlide] = useState<{ preview: number; cancelled: boolean } | null>(null);
  // The slot just chosen stays lit until its page arrives: a lazy page keeps the old one up meanwhile.
  const [landing, setLanding] = useState<{ index: number; from: number } | null>(null);
  if (landing && landing.from !== selectedIndex) setLanding(null);
  const settledIndex = landing?.from === selectedIndex ? landing.index : selectedIndex;
  const highlighted = slide && !slide.cancelled ? slide.preview : settledIndex;

  const metricsValue = useMotionValue(
    createUniformNavRailMetrics({ itemCount: count, tileSizePx: 56, verticalPaddingPx: 8, itemSpacingPx: 4 }),
  );
  const sizesValue = useMotionValue<readonly number[]>([]);
  const fractionalIndex = useMotionValue(Math.max(0, selectedIndex));
  const finger = useMotionValue(0);
  const nudge = useMotionValue(0);
  const stretchCross = useMotionValue(1);
  const stretchMain = useMotionValue(1);
  const dropletOpacity = useMotionValue(0);
  const dropletPop = useMotionValue(0.88);

  const springIndex = useSpring(fractionalIndex, { stiffness: 520, damping: 36, mass: 0.55 });
  const springFinger = useSpring(finger, { stiffness: 680, damping: 38, mass: 0.42 });
  const springNudge = useSpring(nudge, { stiffness: 460, damping: 32, mass: 0.5 });
  const springStretchCross = useSpring(stretchCross, { stiffness: 420, damping: 26, mass: 0.5 });
  const springStretchMain = useSpring(stretchMain, { stiffness: 420, damping: 26, mass: 0.5 });
  const springOpacity = useSpring(dropletOpacity, { stiffness: 520, damping: 40, mass: 0.5 });
  const springPop = useSpring(dropletPop, { stiffness: 420, damping: 26, mass: 0.5 });

  // With reduced motion everything goes straight to its place.
  const shownIndex = still ? fractionalIndex : springIndex;
  const shownFinger = still ? finger : springFinger;
  const shownNudge = still ? nudge : springNudge;
  const shownStretchCross = still ? stretchCross : springStretchCross;
  const shownStretchMain = still ? stretchMain : springStretchMain;
  const shownOpacity = still ? dropletOpacity : springOpacity;
  const shownPop = still ? dropletPop : springPop;

  const position = useTransform(() => interpolateCenterY(metricsValue.get(), shownIndex.get()));
  const size = useTransform(() => interpolateCenterY({ centers: sizesValue.get() }, shownIndex.get()) || 0);
  const dropletMain = useTransform(() => shownStretchMain.get() * shownPop.get());
  const dropletCross = useTransform(() => shownStretchCross.get() * shownPop.get());
  const visibility = useTransform(shownOpacity, (value) => (value > 0.01 ? 'visible' : 'hidden'));

  const measure = (list: HTMLElement) => {
    const { metrics, sizes } = measureRef.current(list);
    metricsValue.set(metrics);
    sizesValue.set(sizes);
    return metrics;
  };

  /** Puts the highlight back on a slot once no finger is on the rail. */
  const settle = (index: number) => {
    window.clearTimeout(stillTimerRef.current);
    stretchCross.set(1);
    stretchMain.set(1);
    nudge.set(0);
    dropletOpacity.set(0);
    dropletPop.set(0.88);
    setSlide(null);
    if (index >= 0) fractionalIndex.set(index);
  };

  useLayoutEffect(() => {
    measure(listRef.current!);
    if (pointerIdRef.current === null && selectedIndex >= 0) {
      fractionalIndex.set(selectedIndex);
      // The first placement is not a glide from the start of the list.
      if (!placedRef.current) springIndex.jump(selectedIndex);
      placedRef.current = true;
    }
    // `measure` only reads the DOM and writes motion values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex, count, layoutKey]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const metrics = measure(list);
      if (gestureRef.current) gestureRef.current = { ...gestureRef.current, metrics };
    });
    observer.observe(list);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(clickTimerRef.current);
      window.clearTimeout(stillTimerRef.current);
    },
    [],
  );

  /** `main` runs along the slide from the list's start; `cross` across it, from the surface's edge. */
  const pointAt = (list: HTMLElement, clientX: number, clientY: number) => {
    const outer = list.parentElement!.getBoundingClientRect();
    const inner = list.getBoundingClientRect();
    return vertical
      ? { cross: clientX - outer.left, main: clientY - inner.top + list.scrollTop }
      : { cross: clientY - outer.top, main: clientX - inner.left + list.scrollLeft };
  };

  const tick = (pointerType: string) => {
    if (hapticsEnabled && pointerType !== 'mouse') void selection();
  };

  const dropAt = (list: HTMLElement, main: number) =>
    main - (vertical ? list.scrollTop : list.scrollLeft) + (dropOffset?.(list) ?? 0);

  /** Moves the drop and the highlight to where the gesture is now. */
  const follow = (gesture: NavRailGestureState, list: HTMLElement) => {
    const { metrics, fingerXPx, fingerYPx, railWidthPx, velocityYPx, isCancelled, selectedIndex: home } = gesture;
    const stretch = computeDropletStretch(velocityYPx, still);
    finger.set(dropAt(list, fingerYPx));
    nudge.set(still ? 0 : computeDropletNudgeX(fingerXPx, railWidthPx, metrics.tileSizePx));
    stretchCross.set(stretch.scaleX);
    stretchMain.set(stretch.scaleY);
    dropletOpacity.set(isCancelled ? 0.35 : 1);
    if (!isCancelled) fractionalIndex.set(fractionalIndexAt(metrics, fingerYPx));
    else if (home >= 0) fractionalIndex.set(home);
    setSlide((previous) =>
      previous?.preview === gesture.activeIndex && previous.cancelled === isCancelled
        ? previous
        : { preview: gesture.activeIndex, cancelled: isCancelled },
    );
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    suppressClickRef.current = false;
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (pointerIdRef.current !== null || !event.isPrimary || event.button !== 0 || modified) return;

    const list = event.currentTarget;
    const metrics = measure(list);
    const { cross, main } = pointAt(list, event.clientX, event.clientY);
    const surface = list.parentElement!;
    const breadth = (vertical ? surface.offsetWidth : surface.offsetHeight) || (vertical ? 72 : 44);
    const gesture = startNavRailGesture(createNavRailGestureState(metrics, breadth, selectedIndex), cross, main);

    gestureRef.current = gesture;
    pointerIdRef.current = event.pointerId;
    pressedYRef.current = event.clientY;
    setLanding(null);
    list.setPointerCapture?.(event.pointerId);

    // The drop appears under the finger; it does not fly in from the last press.
    const start = dropAt(list, gesture.fingerYPx);
    finger.set(start);
    springFinger.jump(start);
    // Nothing is highlighted on a page that is not on the rail, so nothing glides.
    if (selectedIndex < 0) springIndex.jump(gesture.activeIndex);
    dropletPop.set(still ? 1 : 1.08);
    follow(gesture, list);
    if (gesture.activeIndex !== selectedIndex) tick(event.pointerType);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pressed = gestureRef.current;
    if (!pressed || event.pointerId !== pointerIdRef.current) return;

    let gesture = pressed;
    const list = event.currentTarget;
    const samples = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const sample of samples.length > 0 ? samples : [event.nativeEvent]) {
      const { cross, main } = pointAt(list, sample.clientX, sample.clientY);
      const move = moveNavRailGesture(gesture, cross, main);
      gesture = move.nextState;
      if (move.slotChanged) tick(event.pointerType);
    }
    gestureRef.current = gesture;

    const dragged = Math.abs(event.clientY - pressedYRef.current) > DRAG_PX;
    if (vertical && dragged && !gesture.isCancelled && list.scrollHeight > list.clientHeight) {
      const { top, bottom } = list.getBoundingClientRect();
      if (event.clientY < top + EDGE_PX) list.scrollTop -= EDGE_STEP_PX;
      else if (event.clientY > bottom - EDGE_PX) list.scrollTop += EDGE_STEP_PX;
    }
    follow(gesture, list);

    // A resting finger lets the drop relax, and the tile comes to sit on the slot
    // it would choose, never stranded between two with its white icon outside it.
    window.clearTimeout(stillTimerRef.current);
    stillTimerRef.current = window.setTimeout(() => {
      stretchCross.set(1);
      stretchMain.set(1);
      if (!gesture.isCancelled) fractionalIndex.set(gesture.activeIndex);
    }, STILL_AFTER_MS);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || event.pointerId !== pointerIdRef.current) return;

    const list = event.currentTarget;
    const { cross, main } = pointAt(list, event.clientX, event.clientY);
    const { committedIndex, didSlide } = endNavRailGesture(moveNavRailGesture(gesture, cross, main).nextState);
    gestureRef.current = null;
    pointerIdRef.current = null;
    if (list.hasPointerCapture?.(event.pointerId)) list.releasePointerCapture(event.pointerId);

    // This press is dealt with here, so its click must not also follow a link.
    suppressClickRef.current = true;
    window.clearTimeout(clickTimerRef.current);
    clickTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
    }, CLICK_GUARD_MS);

    // The menu can lose items while a finger is down, so the slot may be gone.
    const landed = committedIndex !== null && committedIndex >= 0 && committedIndex < count ? committedIndex : null;
    settle(landed ?? selectedIndex);
    if (landed === null) return;
    setLanding({ index: landed, from: selectedIndex });
    onCommit(landed);
    // A tap already ticked when it went down; a slide gets a thud where it lands.
    void emit('navigation', { pointerType: event.pointerType, channel: didSlide ? 'all' : 'sound' });
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    // Touch first captures to the link under the finger; its loss bubbles up here.
    if (event.type === 'lostpointercapture' && event.target !== event.currentTarget) return;
    if (!gestureRef.current || event.pointerId !== pointerIdRef.current) return;
    gestureRef.current = cancelNavRailGesture(gestureRef.current);
    pointerIdRef.current = null;
    settle(selectedIndex);
  };

  const handleClickCapture = (event: MouseEvent) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    still,
    filterId,
    slide,
    highlighted,
    /** The gliding highlight: where it is, how long it is, and its fractional slot. */
    position,
    size,
    shownIndex,
    stretchX: vertical ? shownStretchCross : shownStretchMain,
    stretchY: vertical ? shownStretchMain : shownStretchCross,
    droplet: {
      x: vertical ? shownNudge : shownFinger,
      y: vertical ? shownFinger : shownNudge,
      scaleX: vertical ? dropletCross : dropletMain,
      scaleY: vertical ? dropletMain : dropletCross,
      visibility,
    },
    opacity: shownOpacity,
    nudge: shownNudge,
    listProps: {
      ref: listRef,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onLostPointerCapture: handlePointerCancel,
      onClickCapture: handleClickCapture,
      // The keyboard's own click must never be taken for the one that trails a press.
      onKeyDown: () => {
        suppressClickRef.current = false;
      },
      // Holding still on a link opens the browser's link menu, which would end the slide.
      onContextMenu: (event: { preventDefault: () => void }) => {
        if (pointerIdRef.current !== null) event.preventDefault();
      },
      // Dragging a link with a mouse would take the pointer away.
      onDragStart: (event: { preventDefault: () => void }) => event.preventDefault(),
    },
    /** For each link's own click: the keyboard and screen readers. */
    onLinkClick: () => void emit('navigation', { channel: 'sound' }),
  };
}
