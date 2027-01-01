import { describe, expect, it } from 'vitest';
import {
  computeDropletNudgeX,
  computeDropletStretch,
  computeSlotProximity,
  cancelNavRailGesture,
  createMeasuredNavRailMetrics,
  createNavRailGestureState,
  createUniformNavRailMetrics,
  endNavRailGesture,
  fractionalIndexAt,
  interpolateCenterY,
  isOutsideRailCancelBounds,
  moveNavRailGesture,
  nearestIndexAt,
  startNavRailGesture,
} from '../liquidGlassNavModel';

// Same numbers as NavRailGestureTest.kt: 7 items, 60px tile, 22px padding, 43px gap.
const metrics = createUniformNavRailMetrics({
  itemCount: 7,
  tileSizePx: 60,
  verticalPaddingPx: 22,
  itemSpacingPx: 43,
});
const idle = (selectedIndex = 2) => createNavRailGestureState(metrics, 72, selectedIndex);
const centre = (index: number) => metrics.centers[index];

describe('slot geometry', () => {
  it('computes the exact seven slot centres of the reference bar', () => {
    expect(metrics.centers).toEqual([52, 155, 258, 361, 464, 567, 670]);
  });

  it('interpolates the fractional index midway between tiles', () => {
    expect(fractionalIndexAt(metrics, (centre(2) + centre(3)) / 2)).toBeCloseTo(2.5, 2);
  });

  it('handles an uneven gap, such as the Coach divider', () => {
    const uneven = createMeasuredNavRailMetrics([30, 90, 180], 30);
    expect(fractionalIndexAt(uneven, 60)).toBeCloseTo(0.5);
    expect(fractionalIndexAt(uneven, 135)).toBeCloseTo(1.5);
    expect(interpolateCenterY(uneven, 1.5)).toBeCloseTo(135);
    expect(nearestIndexAt(uneven, 136)).toBe(2);
    expect(nearestIndexAt(uneven, 134)).toBe(1);
  });

  it('stays in range for hostile input', () => {
    expect(fractionalIndexAt(metrics, Number.NaN)).toBe(0);
    expect(fractionalIndexAt(metrics, 10_000)).toBe(6);
    expect(nearestIndexAt(metrics, -10_000)).toBe(0);
    expect(nearestIndexAt(createMeasuredNavRailMetrics([], 30), 100)).toBe(0);
  });
});

describe('gesture', () => {
  it('tracks a slide across slots and commits on release', () => {
    const start = startNavRailGesture(idle(), 36, centre(0));
    expect(start.isPressed).toBe(true);
    expect(start.activeIndex).toBe(0);

    const first = moveNavRailGesture(start, 36, centre(2));
    const second = moveNavRailGesture(first.nextState, 36, centre(5));
    expect(first.slotChanged).toBe(true);
    expect(second.nextState.activeIndex).toBe(5);

    const end = endNavRailGesture(second.nextState);
    expect(end).toMatchObject({ committedIndex: 5, didSlide: true });
    expect(end.nextState).toMatchObject({ isPressed: false, selectedIndex: 5 });
    expect(start.activeIndex).toBe(0); // earlier states are never changed
  });

  it('reports a tap as not sliding', () => {
    expect(endNavRailGesture(startNavRailGesture(idle(), 36, centre(4)))).toMatchObject({
      committedIndex: 4,
      didSlide: false,
    });
  });

  it('stretches the droplet vertically with slide velocity', () => {
    const moved = moveNavRailGesture(startNavRailGesture(idle(), 36, centre(1)), 36, centre(3));
    const stretch = computeDropletStretch(moved.nextState.velocityYPx);
    expect(stretch.scaleY).toBeGreaterThan(1.05);
    expect(stretch.scaleX).toBeLessThan(1);
    expect(stretch.scaleX ** 2 * stretch.scaleY).toBeCloseTo(1);
  });

  it('does not stretch when still, not finite or with reduced motion', () => {
    const identity = { scaleX: 1, scaleY: 1 };
    expect(computeDropletStretch(0.5)).toEqual(identity);
    expect(computeDropletStretch(Number.POSITIVE_INFINITY)).toEqual(identity);
    expect(computeDropletStretch(100, true)).toEqual(identity);
  });

  it('cancels more than 56px off the rail and recovers on the way back', () => {
    const start = startNavRailGesture(idle(6), 36, centre(6));
    const off = moveNavRailGesture(start, 72 + 57, centre(3));
    expect(off.nextState).toMatchObject({ isCancelled: true, activeIndex: 6 });
    expect(off.slotChanged).toBe(false);
    expect(endNavRailGesture(off.nextState).committedIndex).toBeNull();
    expect(endNavRailGesture(off.nextState).nextState.selectedIndex).toBe(6);

    const back = moveNavRailGesture(off.nextState, 36, centre(3));
    expect(back.nextState).toMatchObject({ isCancelled: false, activeIndex: 3 });
    expect(back.slotChanged).toBe(true);
  });

  it('allows a little drift and rejects more, on both sides', () => {
    expect(isOutsideRailCancelBounds(72 + 56, 72)).toBe(false);
    expect(isOutsideRailCancelBounds(72 + 57, 72)).toBe(true);
    expect(isOutsideRailCancelBounds(-57, 72)).toBe(true);
  });

  it('reverts on pointercancel', () => {
    const moved = moveNavRailGesture(startNavRailGesture(idle(1), 36, centre(0)), 36, centre(5));
    expect(cancelNavRailGesture(moved.nextState)).toMatchObject({
      isPressed: false,
      activeIndex: 1,
      selectedIndex: 1,
      velocityYPx: 0,
    });
  });

  it('ignores moves and releases that no press started', () => {
    expect(moveNavRailGesture(idle(), 36, 300).nextState).toEqual(idle());
    expect(endNavRailGesture(idle()).committedIndex).toBeNull();
  });

  it('nudges sideways within a quarter tile and fades icon proximity', () => {
    expect(computeDropletNudgeX(36, 72, 60)).toBe(0);
    expect(computeDropletNudgeX(500, 72, 60)).toBe(15);
    expect(computeDropletNudgeX(-500, 72, 60)).toBe(-15);
    expect(computeSlotProximity(2.25, 2)).toBeCloseTo(0.75);
    expect(computeSlotProximity(2.25, 5)).toBe(0);
  });
});
