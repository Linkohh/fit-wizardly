/**
 * Geometry, physics and gesture state for the Liquid Glass navigation rail.
 * Pure and immutable: no DOM, no React. Y is measured inside the scrolling list,
 * X from the rail's left edge.
 */

export interface NavRailSlotMetrics {
  itemCount: number;
  /** Icon centres, top to bottom. The gaps need not be equal. */
  centers: readonly number[];
  tileSizePx: number;
  minY: number;
  maxY: number;
}

export interface NavRailGestureState {
  metrics: NavRailSlotMetrics;
  railWidthPx: number;
  /** The committed page's slot, or -1 when the page is not on the rail. */
  selectedIndex: number;
  isPressed: boolean;
  /** The slot being previewed. */
  activeIndex: number;
  fingerXPx: number;
  fingerYPx: number;
  velocityYPx: number;
  /** True while the finger is pulled off the side of the rail. */
  isCancelled: boolean;
  didSlide: boolean;
}

export const RAIL_CANCEL_DISTANCE_PX = 56;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function createMeasuredNavRailMetrics(centers: readonly number[], tileSizePx: number): NavRailSlotMetrics {
  const slots = centers.length > 0 ? [...centers] : [0];
  const tile = Math.max(1, tileSizePx);
  return {
    itemCount: slots.length,
    centers: slots,
    tileSizePx: tile,
    minY: slots[0] - tile * 0.15,
    maxY: slots[slots.length - 1] + tile * 0.15,
  };
}

export function createUniformNavRailMetrics({
  itemCount,
  tileSizePx,
  verticalPaddingPx,
  itemSpacingPx,
}: {
  itemCount: number;
  tileSizePx: number;
  verticalPaddingPx: number;
  itemSpacingPx: number;
}): NavRailSlotMetrics {
  const tile = Math.max(1, tileSizePx);
  const pitch = tile + Math.max(0, itemSpacingPx);
  const centers = Array.from({ length: Math.max(1, itemCount) }, (_, i) => verticalPaddingPx + tile / 2 + i * pitch);
  return createMeasuredNavRailMetrics(centers, tile);
}

export function nearestIndexAt({ centers }: NavRailSlotMetrics, yPx: number): number {
  if (!Number.isFinite(yPx)) return 0;
  let nearest = 0;
  for (let i = 1; i < centers.length; i += 1) {
    if (Math.abs(centers[i] - yPx) <= Math.abs(centers[nearest] - yPx)) nearest = i;
  }
  return nearest;
}

export function clampedFingerY({ minY, maxY, centers }: NavRailSlotMetrics, yPx: number): number {
  return Number.isFinite(yPx) ? clamp(yPx, minY, maxY) : centers[0];
}

/** 2.5 is halfway between the third and fourth slot. */
export function fractionalIndexAt({ centers }: NavRailSlotMetrics, yPx: number): number {
  if (!Number.isFinite(yPx) || yPx <= centers[0]) return 0;
  for (let i = 1; i < centers.length; i += 1) {
    if (yPx <= centers[i]) return i - 1 + (yPx - centers[i - 1]) / (centers[i] - centers[i - 1]);
  }
  return centers.length - 1;
}

export function interpolateCenterY({ centers }: Pick<NavRailSlotMetrics, 'centers'>, fractionalIndex: number): number {
  const index = clamp(Number.isFinite(fractionalIndex) ? fractionalIndex : 0, 0, centers.length - 1);
  const below = Math.floor(index);
  const above = Math.min(below + 1, centers.length - 1);
  return centers[below] + (centers[above] - centers[below]) * (index - below);
}

/** Surface tension: a fast drop gets taller and narrower, keeping its area. */
export function computeDropletStretch(velocityYPx: number, reduceMotion = false) {
  const speed = Math.abs(velocityYPx);
  if (reduceMotion || !Number.isFinite(speed) || speed < 0.6) return { scaleX: 1, scaleY: 1 };
  const scaleY = 1 + 0.28 * Math.min(1, speed / 38);
  return { scaleX: 1 / Math.sqrt(scaleY), scaleY };
}

export function computeDropletNudgeX(xPx: number, railWidthPx: number, tileSizePx: number): number {
  const limit = tileSizePx * 0.25;
  return clamp((xPx - railWidthPx / 2) * 0.22, -limit, limit);
}

export function isOutsideRailCancelBounds(
  fingerXPx: number,
  railWidthPx: number,
  distancePx = RAIL_CANCEL_DISTANCE_PX,
): boolean {
  return fingerXPx < -distancePx || fingerXPx > railWidthPx + distancePx;
}

/** 1 when the gliding highlight is on the slot, 0 once it is a whole slot away. */
export function computeSlotProximity(animatedIndex: number, slot: number): number {
  return Math.max(0, 1 - Math.abs(animatedIndex - slot));
}

export function createNavRailGestureState(
  metrics: NavRailSlotMetrics,
  railWidthPx: number,
  selectedIndex: number,
): NavRailGestureState {
  return {
    metrics,
    railWidthPx,
    selectedIndex,
    isPressed: false,
    activeIndex: selectedIndex,
    fingerXPx: 0,
    fingerYPx: 0,
    velocityYPx: 0,
    isCancelled: false,
    didSlide: false,
  };
}

export function startNavRailGesture(state: NavRailGestureState, xPx: number, yPx: number): NavRailGestureState {
  return {
    ...state,
    isPressed: true,
    activeIndex: nearestIndexAt(state.metrics, yPx),
    fingerXPx: xPx,
    fingerYPx: clampedFingerY(state.metrics, yPx),
    velocityYPx: 0,
    isCancelled: false,
    didSlide: false,
  };
}

export function moveNavRailGesture(state: NavRailGestureState, xPx: number, yPx: number) {
  if (!state.isPressed) return { nextState: state, slotChanged: false };

  const fingerYPx = clampedFingerY(state.metrics, yPx);
  const isCancelled = isOutsideRailCancelBounds(xPx, state.railWidthPx);
  const activeIndex = isCancelled ? state.selectedIndex : nearestIndexAt(state.metrics, fingerYPx);
  const slotChanged = !isCancelled && activeIndex !== state.activeIndex;

  return {
    nextState: {
      ...state,
      activeIndex,
      fingerXPx: xPx,
      fingerYPx,
      velocityYPx: state.velocityYPx * 0.45 + (fingerYPx - state.fingerYPx) * 0.55,
      isCancelled,
      didSlide: state.didSlide || slotChanged || isCancelled,
    },
    slotChanged,
  };
}

export function cancelNavRailGesture(state: NavRailGestureState): NavRailGestureState {
  return {
    ...state,
    isPressed: false,
    activeIndex: state.selectedIndex,
    velocityYPx: 0,
    isCancelled: false,
    didSlide: false,
  };
}

export function endNavRailGesture(state: NavRailGestureState) {
  const { didSlide } = state;
  if (!state.isPressed || state.isCancelled) {
    return { nextState: cancelNavRailGesture(state), committedIndex: null, didSlide };
  }
  const committedIndex = state.activeIndex;
  return {
    nextState: { ...cancelNavRailGesture(state), selectedIndex: committedIndex, activeIndex: committedIndex },
    committedIndex,
    didSlide,
  };
}
