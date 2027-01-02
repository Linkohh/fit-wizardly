import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useIsMobile, useViewportTier } from './use-mobile';

/**
 * What an unfolding iPhone Duo does (read from its web view): "resize" and the media
 * query change both arrive while innerWidth still holds the closed width, and nothing
 * fires after innerWidth catches up.
 */
describe('viewport hooks on a foldable', () => {
  const width = window.innerWidth;
  afterEach(() => {
    vi.unstubAllGlobals();
    window.innerWidth = width;
  });

  function fakeScreen(initial: number) {
    let screen = initial;
    const listeners = new Set<() => void>();
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return screen >= Number(/min-width: (\d+)px/.exec(query)?.[1] ?? Infinity);
      },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }));
    window.innerWidth = initial;
    return {
      listeners,
      unfold: (next: number) =>
        act(() => {
          screen = next;
          window.dispatchEvent(new Event('resize'));
          listeners.forEach((listener) => listener());
        }),
    };
  }

  it('follows the styles while innerWidth is still the closed width', () => {
    const device = fakeScreen(466);
    const { result, unmount } = renderHook(() => ({ mobile: useIsMobile(), tier: useViewportTier() }));
    expect(result.current).toEqual({ mobile: true, tier: 'phone' });

    device.unfold(951);
    expect(result.current).toEqual({ mobile: false, tier: 'tablet' });
    device.unfold(466);
    expect(result.current).toEqual({ mobile: true, tier: 'phone' });

    unmount();
    expect(device.listeners.size).toBe(0);
  });
});
