import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Apple, BarChart, Calendar, Dumbbell, History, Home, Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePreferencesStore } from '@/hooks/useUserPreferences';
import { LiquidGlassNav, type LiquidGlassNavItem } from '../LiquidGlassNav';
import { createUniformNavRailMetrics } from '../liquidGlassNavModel';

const haptics = vi.hoisted(() => ({ selection: vi.fn(), impact: vi.fn(), notification: vi.fn() }));
vi.mock('@/hooks/useHaptics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useHaptics')>()),
  useHaptics: () => haptics,
}));

const items: LiquidGlassNavItem[] = [
  { path: '/', label: 'Home', icon: Home, section: 'main' },
  { path: '/wizard', label: 'Create', icon: Plus, section: 'main' },
  { path: '/plan', label: 'Plan', icon: Calendar, section: 'main' },
  { path: '/exercises', label: 'Exercises', icon: Dumbbell, section: 'main' },
  { path: '/history', label: 'History', icon: History, section: 'main' },
  { path: '/analytics', label: 'Analytics', icon: BarChart, section: 'main' },
  { path: '/nutrition', label: 'Nutrition', icon: Apple, section: 'main' },
];

// JSDOM has no layout, so the rail falls back to these evenly spaced slots.
const { centers } = createUniformNavRailMetrics({
  itemCount: 7,
  tileSizePx: 56,
  verticalPaddingPx: 8,
  itemSpacingPx: 4,
});

function Path() {
  return <output data-testid="path">{useLocation().pathname}</output>;
}

function renderRail(props: Partial<React.ComponentProps<typeof LiquidGlassNav>> = {}, start = '/') {
  const list = props.items ?? items;
  function Rail() {
    const { pathname } = useLocation();
    return (
      <LiquidGlassNav
        aria-label="App sections"
        placement="leading"
        strip={false}
        isCurrent={(path) => path === pathname}
        {...props}
        items={list}
      />
    );
  }
  const view = render(
    <MemoryRouter initialEntries={[start]}>
      <Rail />
      <Path />
    </MemoryRouter>,
  );
  const surface = view.container.querySelector<HTMLElement>('.aetheric-rail__list')!;
  const pointer = (type: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel', slot: number, init = {}) =>
    fireEvent[type](surface, {
      pointerId: 1,
      isPrimary: true,
      button: 0,
      pointerType: 'touch',
      clientX: 36,
      clientY: centers[slot],
      ...init,
    });
  return { ...view, surface, pointer };
}

const path = () => screen.getByTestId('path').textContent;
const link = (name: string) => screen.getByRole('link', { name });
const settings = (patch: object) =>
  act(() => usePreferencesStore.setState((state) => ({ settings: { ...state.settings, ...patch } })));

describe('LiquidGlassNav gestures', () => {
  const original = usePreferencesStore.getState().settings;

  beforeEach(() => vi.clearAllMocks());
  afterEach(() => act(() => usePreferencesStore.setState({ settings: original })));

  it('navigates once on a tap and swallows the click that follows', () => {
    const { pointer } = renderRail();
    pointer('pointerDown', 2);
    expect(path()).toBe('/');
    pointer('pointerUp', 2);
    expect(path()).toBe('/plan');
    // The browser's own click after the press must not reach the link it started on.
    expect(fireEvent.click(link('Home'))).toBe(false);
    expect(path()).toBe('/plan');
  });

  it('slides across all seven slots, ticking each, and navigates only on release', () => {
    const { pointer } = renderRail();
    pointer('pointerDown', 0);
    expect(haptics.selection).not.toHaveBeenCalled();
    for (let slot = 1; slot < 7; slot += 1) pointer('pointerMove', slot);

    expect(haptics.selection).toHaveBeenCalledTimes(6);
    expect(path()).toBe('/');
    expect(link('Home')).toHaveAttribute('aria-current', 'page');
    expect(link('Nutrition')).toHaveAttribute('data-slide-active', 'true');

    pointer('pointerUp', 6);
    expect(path()).toBe('/nutrition');
    expect(link('Nutrition')).toHaveAttribute('aria-current', 'page');
    expect(link('Nutrition')).not.toHaveAttribute('data-slide-active');
  });

  it('keeps the page when the finger is pulled off the rail', () => {
    const { pointer } = renderRail({}, '/nutrition');
    pointer('pointerDown', 6);
    pointer('pointerMove', 3);
    pointer('pointerMove', 3, { clientX: 72 + 57 });
    expect(link('Exercises')).not.toHaveAttribute('data-slide-active');
    pointer('pointerUp', 3, { clientX: 200 });
    expect(path()).toBe('/nutrition');
  });

  it('reverts when the system takes the pointer away', () => {
    const { pointer } = renderRail();
    pointer('pointerDown', 0);
    pointer('pointerMove', 4);
    pointer('pointerCancel', 4);
    pointer('pointerUp', 4);
    expect(path()).toBe('/');
    expect(screen.getByRole('navigation')).not.toHaveClass('is-sliding');
  });

  it('is not cancelled by a child giving up its capture', () => {
    const { pointer } = renderRail();
    pointer('pointerDown', 0);
    fireEvent.lostPointerCapture(link('Home'), { pointerId: 1 });
    pointer('pointerUp', 3);
    expect(path()).toBe('/exercises');
  });

  it('stays silent with haptics switched off', () => {
    settings({ haptics: false });
    const { pointer } = renderRail();
    pointer('pointerDown', 2);
    pointer('pointerMove', 4);
    pointer('pointerUp', 4);
    expect(haptics.selection).not.toHaveBeenCalled();
    expect(haptics.impact).not.toHaveBeenCalled();
  });

  it('does not vibrate for a mouse', () => {
    const { pointer } = renderRail();
    const mouse = { pointerType: 'mouse' };
    pointer('pointerDown', 2, mouse);
    pointer('pointerMove', 4, mouse);
    pointer('pointerUp', 4, mouse);
    expect(haptics.selection).not.toHaveBeenCalled();
    expect(haptics.impact).not.toHaveBeenCalled();
  });

  it('ignores right clicks and modified clicks', () => {
    const { pointer } = renderRail();
    for (const init of [{ button: 2 }, { metaKey: true }]) {
      pointer('pointerDown', 3, init);
      pointer('pointerUp', 3, init);
    }
    expect(path()).toBe('/');
  });

  it('keeps plain link activation, as the keyboard and screen readers use it', () => {
    renderRail();
    fireEvent.click(link('History'));
    expect(path()).toBe('/history');
  });

  it('keeps the strip, trailing and Coach divider contracts', () => {
    const coach = [...items, { path: '/clients', label: 'Clients', icon: Users, section: 'coach' }];
    const { container, pointer } = renderRail({ strip: true, placement: 'trailing', items: coach });
    const nav = screen.getByRole('navigation');
    expect(nav).toHaveClass('aetheric-rail--strip', 'aetheric-rail--trailing', 'liquid-glass-pill');
    expect(nav).toHaveAttribute('data-nav-rail', 'trailing');
    expect(nav.querySelector(':scope > .liquid-specular-rim')).not.toBeNull();
    expect(screen.getByRole('separator')).toBeInTheDocument();
    expect(link('Create')).toHaveAttribute('title', 'Create');
    expect(link('Create').textContent).toBe('Create');
    expect(container.querySelector('filter')).toHaveAttribute('color-interpolation-filters', 'sRGB');

    pointer('pointerDown', 1);
    pointer('pointerUp', 1);
    expect(path()).toBe('/wizard');
  });

  it('brings the tile onto the previewed slot when the finger rests between two', async () => {
    settings({ reducedMotion: true });
    const { container, pointer } = renderRail();
    pointer('pointerDown', 0);
    pointer('pointerMove', 2, { clientY: centers[2] + 25 });
    const tile = () => container.querySelector<HTMLElement>('.aetheric-rail__gliding-squircle')!.style.transform;
    await waitFor(() => expect(tile()).toBe(`translateY(${centers[2]}px)`));
    pointer('pointerUp', 2);
  });

  it('survives the menu shrinking under a held finger', () => {
    const errors: string[] = [];
    const record = (event: ErrorEvent) => {
      errors.push(event.message);
      event.preventDefault();
    };
    window.addEventListener('error', record);
    function Shrinking() {
      const [count, setCount] = useState(7);
      return (
        <>
          <button type="button" onClick={() => setCount(4)}>
            shrink
          </button>
          <LiquidGlassNav
            aria-label="App sections"
            placement="leading"
            strip={false}
            isCurrent={(path) => path === '/'}
            items={items.slice(0, count)}
          />
        </>
      );
    }
    const { container } = render(
      <MemoryRouter>
        <Shrinking />
        <Path />
      </MemoryRouter>,
    );
    const surface = container.querySelector<HTMLElement>('.aetheric-rail__list')!;
    const at = { pointerId: 1, isPrimary: true, button: 0, clientX: 36, clientY: centers[6] };
    fireEvent.pointerDown(surface, at);
    fireEvent.click(screen.getByRole('button', { name: 'shrink' }));
    fireEvent.pointerUp(surface, at);
    window.removeEventListener('error', record);
    expect(errors).toEqual([]);
    expect(path()).toBe('/');
  });

  it('stops the long-press link menu only while a finger is down', () => {
    const { pointer } = renderRail();
    expect(fireEvent.contextMenu(link('Plan'))).toBe(true);
    pointer('pointerDown', 2);
    expect(fireEvent.contextMenu(link('Plan'))).toBe(false);
    pointer('pointerUp', 2);
    expect(fireEvent.contextMenu(link('Plan'))).toBe(true);
  });

  it('does not scroll a short rail until the finger really moves', () => {
    const { pointer, surface } = renderRail();
    Object.defineProperties(surface, {
      scrollHeight: { value: 400 },
      clientHeight: { value: 200 },
      scrollTop: { value: 0, writable: true },
    });
    pointer('pointerDown', 5);
    pointer('pointerMove', 5, { clientY: centers[5] + 3 });
    pointer('pointerMove', 5, { clientY: centers[5] - 3 });
    expect(surface.scrollTop).toBe(0);
    pointer('pointerMove', 5, { clientY: centers[5] + 30 });
    expect(surface.scrollTop).toBeGreaterThan(0);
    pointer('pointerCancel', 5);
  });

  it('keeps the chosen slot lit while its page is still loading', () => {
    // The route has not changed yet, as while a lazy page downloads.
    const { pointer, container } = renderRail({ isCurrent: (current) => current === '/' });
    pointer('pointerDown', 2);
    pointer('pointerUp', 2);
    const lit = () => container.querySelector('.aetheric-rail__icon.is-active')!.closest('a');
    expect(lit()).toBe(link('Plan'));
  });

  it('still swallows a late click, but never the keyboard', () => {
    vi.useFakeTimers();
    const { pointer, surface } = renderRail();
    pointer('pointerDown', 2);
    pointer('pointerUp', 2);
    act(() => void vi.advanceTimersByTime(200));
    expect(fireEvent.click(link('Home'))).toBe(false);
    pointer('pointerDown', 2);
    pointer('pointerUp', 2);
    fireEvent.keyDown(surface, { key: 'Enter' });
    fireEvent.click(link('History'));
    expect(path()).toBe('/history');
    vi.useRealTimers();
  });

  it('works with reduced motion', () => {
    settings({ reducedMotion: true });
    const { pointer } = renderRail();
    pointer('pointerDown', 0);
    pointer('pointerMove', 5);
    pointer('pointerUp', 5);
    expect(path()).toBe('/analytics');
  });
});
