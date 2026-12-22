import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandTicker } from '@/components/brand/BrandTicker';

const motion = vi.hoisted(() => ({ reduce: false }));

vi.mock('@/hooks/use-motion-preferences', () => ({
  useMotionPreferences: () => ({
    shouldReduceMotion: motion.reduce,
    prefersReducedMotion: motion.reduce,
    reducedMotionEnabled: false,
  }),
}));

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('BrandTicker', () => {
  beforeEach(() => {
    motion.reduce = false;
    setVisibility('visible');
  });
  afterEach(() => setVisibility('visible'));

  it('announces the app name to screen readers exactly once', () => {
    render(<BrandTicker />);
    expect(screen.getAllByText('FitWizard').filter((el) => el.className.includes('sr-only'))).toHaveLength(1);
    expect(document.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('repeats the name in two identical runs for a seamless loop', () => {
    render(<BrandTicker />);
    const runs = document.querySelectorAll('.brand-ticker__run');
    expect(runs).toHaveLength(2);
    expect(runs[0].innerHTML).toBe(runs[1].innerHTML);
  });

  it('shows still text and no moving track when motion is reduced', () => {
    motion.reduce = true;
    render(<BrandTicker />);
    expect(document.querySelector('.brand-ticker__track')).toBeNull();
    expect(document.querySelector('.brand-ticker__inner--static')).not.toBeNull();
  });

  it('pauses while told to and while the app is hidden', () => {
    const { rerender } = render(<BrandTicker paused />);
    const track = () => document.querySelector('.brand-ticker__track');
    expect(track()).toHaveAttribute('data-paused', 'true');

    rerender(<BrandTicker paused={false} />);
    expect(track()).toHaveAttribute('data-paused', 'false');

    act(() => setVisibility('hidden'));
    expect(track()).toHaveAttribute('data-paused', 'true');
  });
});
