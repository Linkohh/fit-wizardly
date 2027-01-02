import { describe, expect, it } from 'vitest';
import { heightAtScreen, zoomAbout } from './pinch';

const view = { top: 100, height: 400, targetY: 0.8, distance: 3, fov: 28 };

describe('pinch zoom', () => {
  it('reads the body height under a point from its place in the view, not in the page', () => {
    expect(heightAtScreen(300, view)).toBeCloseTo(0.8);
    const half = 3 * Math.tan((14 * Math.PI) / 180);
    expect(heightAtScreen(100, view)).toBeCloseTo(0.8 + half);
    expect(heightAtScreen(500, view)).toBeCloseTo(0.8 - half);
  });

  it('keeps the pinched point still: halfway in moves the centre halfway to it', () => {
    expect(zoomAbout(0.8, 1.4, 0.5)).toBeCloseTo(1.1);
    expect(zoomAbout(0.8, 1.4, 1)).toBeCloseTo(0.8);
    expect(zoomAbout(1.1, 1.4, 2)).toBeCloseTo(0.8);
  });
});
