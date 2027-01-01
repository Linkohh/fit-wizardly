import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Home } from 'lucide-react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HeaderNavLinks } from './HeaderNavLinks';

const haptics = vi.hoisted(() => ({ selection: vi.fn(), impact: vi.fn(), notification: vi.fn() }));
vi.mock('@/hooks/useHaptics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useHaptics')>()),
  useHaptics: () => haptics,
}));

const items = ['Home', 'Create Plan', 'View Plan', 'History'].map((label, i) => ({
  path: ['/', '/wizard', '/plan', '/history'][i],
  label,
  icon: Home,
  section: 'primary',
}));

// JSDOM has no layout: the links fall back to 100px slots, 4px apart.
const centre = (slot: number) => 50 + slot * 104;

function Path() {
  return <output data-testid="path">{useLocation().pathname}</output>;
}

function renderLinks(start = '/') {
  function Nav() {
    const { pathname } = useLocation();
    return <HeaderNavLinks items={items} isCurrent={(path) => path === pathname} aria-label="Main navigation" />;
  }
  const { container } = render(
    <MemoryRouter initialEntries={[start]}>
      <Nav />
      <Path />
    </MemoryRouter>,
  );
  const list = container.querySelector<HTMLElement>('.header-glide__list')!;
  const pointer = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', slot: number, init = {}) =>
    fireEvent[type](list, {
      pointerId: 1,
      isPrimary: true,
      button: 0,
      pointerType: 'mouse',
      clientX: centre(slot),
      clientY: 22,
      ...init,
    });
  return { container, pointer };
}

const path = () => screen.getByTestId('path').textContent;
const link = (name: string) => screen.getByRole('link', { name });

describe('HeaderNavLinks', () => {
  beforeEach(() => vi.clearAllMocks());

  it('marks the current page and offers every destination as a link', () => {
    renderLinks('/plan');
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(link('View Plan')).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('link')).toHaveLength(4);
  });

  it('slides sideways and navigates only on release', () => {
    const { pointer } = renderLinks();
    pointer('pointerDown', 0);
    pointer('pointerMove', 2);
    expect(path()).toBe('/');
    expect(link('View Plan')).toHaveAttribute('data-slide-active', 'true');
    pointer('pointerUp', 3);
    expect(path()).toBe('/history');
  });

  it('cancels when pulled down off the header', () => {
    const { pointer } = renderLinks();
    pointer('pointerDown', 0);
    pointer('pointerMove', 2, { clientY: 200 });
    pointer('pointerUp', 2, { clientY: 200 });
    expect(path()).toBe('/');
  });

  it('ticks under a finger', () => {
    const { pointer } = renderLinks();
    const touch = { pointerType: 'touch' };
    pointer('pointerDown', 0, touch);
    pointer('pointerMove', 1, touch);
    expect(haptics.selection).toHaveBeenCalledTimes(1);
  });

  it('still works as plain links', () => {
    renderLinks();
    fireEvent.click(link('History'));
    expect(path()).toBe('/history');
  });

  it('shows no highlight on a page that is not listed', () => {
    const { container } = renderLinks('/profile');
    expect(container.querySelector('.header-glide__pill')).toBeNull();
  });
});
