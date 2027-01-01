import { beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_FOLDABLE_STATE, useFoldableStore } from '@/stores/useFoldableStore';
import { canOpenWindows } from './desktop';

vi.mock('@/lib/platform', () => ({ getNativePlatform: () => 'android' }));

const screenSize = (width: number, height: number) => vi.stubGlobal('screen', { width, height });

describe('canOpenWindows', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    useFoldableStore.setState(INITIAL_FOLDABLE_STATE);
  });

  it('offers a second window on a large screen', () => {
    screenSize(841, 701);

    expect(canOpenWindows()).toBe(true);
  });

  it('offers it on the folded screen of a foldable too', () => {
    screenSize(411, 797);
    useFoldableStore.setState({ isFoldableDevice: true });

    expect(canOpenWindows()).toBe(true);
  });

  it('does not offer it on an ordinary phone', () => {
    screenSize(411, 797);

    expect(canOpenWindows()).toBe(false);
  });
});
