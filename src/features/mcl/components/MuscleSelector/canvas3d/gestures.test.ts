import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGestureTracker } from './gestures';

const touch = (clientX = 0, clientY = 0, pointerId = 1) => ({ pointerId, pointerType: 'touch', button: 0, clientX, clientY });
const mouse = (clientX = 0, clientY = 0) => ({ ...touch(clientX, clientY), pointerType: 'mouse' });

describe('createGestureTracker', () => {
  const onTap = vi.fn();
  const onPreview = vi.fn();
  const tracker = (preview = true) => createGestureTracker({ preview, longPressMs: 380, onTap, onPreview });

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('reports a still press and release as a tap', () => {
    const gestures = tracker();
    gestures.down(touch());
    gestures.up(touch(4, 4));
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('never taps after a drag past 10 px, even back to the start', () => {
    const gestures = tracker();
    gestures.down(mouse());
    gestures.move(mouse(11, 0));
    gestures.up(mouse());
    expect(onTap).not.toHaveBeenCalled();
  });

  it('previews on hold, follows the finger and selects nothing on release', () => {
    const gestures = tracker();
    gestures.down(touch());
    vi.advanceTimersByTime(380);
    expect(gestures.previewing()).toBe(true);
    gestures.move(touch(40, 0));
    gestures.up(touch(40, 0));
    expect(onPreview.mock.calls).toEqual([[{ clientX: 0, clientY: 0 }], [{ clientX: 40, clientY: 0 }], [null]]);
    expect(onTap).not.toHaveBeenCalled();
  });

  it('does not preview for a mouse, and treats a long click as a click', () => {
    const gestures = tracker();
    gestures.down(mouse());
    vi.advanceTimersByTime(1000);
    gestures.up(mouse());
    expect(onPreview).not.toHaveBeenCalled();
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('ignores two fingers, a cancelled press and other buttons', () => {
    const gestures = tracker();
    gestures.down(touch(0, 0, 1));
    gestures.down(touch(50, 0, 2));
    gestures.up(touch(50, 0, 2));
    gestures.up(touch(0, 0, 1));
    gestures.down(touch());
    gestures.cancel(touch());
    gestures.down({ ...mouse(), button: 2 });
    gestures.up({ ...mouse(), button: 2 });
    vi.advanceTimersByTime(1000);
    expect(onTap).not.toHaveBeenCalled();
    expect(onPreview).not.toHaveBeenCalled();
  });
});
