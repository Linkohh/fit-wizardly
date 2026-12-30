import { beforeEach, describe, expect, it, vi } from 'vitest';
import { followReduceTransparency } from './reduceTransparency';

const mocks = vi.hoisted(() => ({
  platform: 'ios',
  getReduceTransparency: vi.fn(),
  addListener: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  registerPlugin: () => ({
    getReduceTransparency: mocks.getReduceTransparency,
    addListener: mocks.addListener,
  }),
}));
vi.mock('@/lib/platform', () => ({ getNativePlatform: () => mocks.platform }));

const isMarked = () => document.documentElement.classList.contains('reduce-transparency');

describe('followReduceTransparency', () => {
  beforeEach(() => {
    mocks.platform = 'ios';
    mocks.getReduceTransparency.mockReset().mockResolvedValue({ value: true });
    mocks.addListener.mockReset().mockResolvedValue({ remove: vi.fn() });
    document.documentElement.classList.remove('reduce-transparency');
  });

  it('marks the page while the iOS setting is on, and follows changes', async () => {
    await followReduceTransparency();
    expect(isMarked()).toBe(true);

    const [event, listener] = mocks.addListener.mock.calls[0];
    expect(event).toBe('change');
    listener({ value: false });
    expect(isMarked()).toBe(false);
  });

  it.each(['android', 'web'])('leaves %s to the CSS media query', async (platform) => {
    mocks.platform = platform;
    await followReduceTransparency();

    expect(mocks.getReduceTransparency).not.toHaveBeenCalled();
    expect(isMarked()).toBe(false);
  });

  it('keeps the glass when an older app build has no plugin', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    mocks.addListener.mockRejectedValue(new Error('not implemented'));

    await expect(followReduceTransparency()).resolves.toBeUndefined();
    expect(isMarked()).toBe(false);
  });
});
