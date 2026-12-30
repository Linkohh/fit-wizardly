import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getNativePlatform } from '@/lib/platform';
import { INITIAL_FOLDABLE_STATE, useFoldableStore } from '@/stores/useFoldableStore';
import { useTrainerStore } from '@/stores/trainerStore';
import { AdaptiveNavigationShell } from '../AdaptiveNavigationShell';
import { FoldableSplitPane } from '../FoldableSplitPane';
import { TabletopSplitView } from '../TabletopSplitView';

vi.mock('@/lib/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/platform')>()),
  getNativePlatform: vi.fn(() => 'web'),
}));

const root = document.documentElement;

function setFold(state: Partial<ReturnType<typeof useFoldableStore.getState>>) {
  act(() => useFoldableStore.setState(state));
}

function renderShell(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AdaptiveNavigationShell>
        <input aria-label="draft" />
      </AdaptiveNavigationShell>
    </MemoryRouter>,
  );
}

afterEach(() => useFoldableStore.setState(INITIAL_FOLDABLE_STATE));

const uprightFold = { x: 440, y: 0, width: 20, height: 800 };
const sidewaysFold = { x: 0, y: 440, width: 800, height: 20 };
const openUpright = { windowSizeClass: 'expanded' as const, hingeRect: uprightFold };

describe('AdaptiveNavigationShell', () => {
  const tablet = { windowSizeClass: 'expanded' as const, isTallWindow: true };

  afterEach(() => {
    vi.mocked(getNativePlatform).mockReturnValue('web');
    useTrainerStore.setState({ isTrainerMode: false });
    vi.unstubAllEnvs();
  });

  it.each([
    ['ordinary web', {}],
    ['a compact native app', { isNativeCapacitor: true }],
    ['a large screen with no fold', { isNativeCapacitor: true, windowSizeClass: 'expanded' as const }],
    ['a sideways fold', { windowSizeClass: 'medium' as const, posture: 'tabletop' as const, hingeRect: sidewaysFold }],
    ['a compact window with a fold', { hingeRect: uprightFold }],
  ])('shows nothing on %s', (_, state) => {
    setFold(state);
    renderShell();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(root.style.getPropertyValue('--app-shell-nav-leading')).toBe('');
  });

  it('shows the rail on a large Android screen with no fold', () => {
    vi.mocked(getNativePlatform).mockReturnValue('android');
    setFold(tablet);
    renderShell();
    expect(screen.getByRole('navigation')).toHaveAttribute('data-nav-rail', 'leading');
  });

  it.each([
    ['a sideways Android phone', 'android', { ...tablet, isTallWindow: false }],
    ['a portrait Android tablet under 840px', 'android', { ...tablet, windowSizeClass: 'medium' as const }],
    ['an iPad', 'ios', tablet],
    ['a desktop browser', 'web', tablet],
  ] as const)('leaves the header menu on %s', (_, platform, state) => {
    vi.mocked(getNativePlatform).mockReturnValue(platform);
    setFold(state);
    renderShell();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('shows a labelled rail on an open upright fold, and keeps it as the device bends', () => {
    renderShell();
    const input = screen.getByRole('textbox');

    setFold(openUpright);
    const rail = screen.getByRole('navigation');
    expect(rail).toHaveAttribute('data-nav-rail', 'leading');
    expect(rail).toHaveClass('aetheric-rail', 'liquid-glass');
    expect(rail.querySelector(':scope > .liquid-specular-rim')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveClass('liquid-press');
    expect(screen.getByRole('link', { name: 'Create' }).textContent).toBe('Create');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(root.style.getPropertyValue('--app-shell-nav-leading')).not.toBe('');

    setFold({ posture: 'book', segmentCount: 2 });
    expect(screen.getByRole('navigation')).toBe(rail);
    expect(screen.getByRole('textbox')).toBe(input);
  });

  it.each(['/onboarding', '/wizard', '/workout/abc/0'])('is hidden on %s', (path) => {
    setFold(openUpright);
    renderShell(path);
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('separates the coach links under their own divider', () => {
    vi.stubEnv('VITE_FEATURE_COACH', 'true');
    useTrainerStore.setState({ isTrainerMode: true });
    setFold(openUpright);
    renderShell();

    expect(screen.getByRole('link', { name: 'Clients' })).toBeInTheDocument();
    expect(screen.getByRole('separator')).toBeInTheDocument();
  });

  it('sits inside the system bar strip as icons, without adding to it', () => {
    setFold({ barPlacement: 'trailing', barInset: 84 });
    renderShell();

    const pill = screen.getByRole('navigation');
    expect(pill).toHaveAttribute('data-nav-rail', 'trailing');
    expect(pill).toHaveClass('aetheric-rail', 'aetheric-rail--strip', 'liquid-glass', 'liquid-glass-pill');
    expect(root.style.getPropertyValue('--app-shell-nav-trailing')).toBe(
      'max(5rem, env(safe-area-inset-right, 0px))',
    );
    const link = screen.getByRole('link', { name: 'Home' });
    expect(link).toHaveAttribute('title', 'Home');
    expect(link.querySelector('.aetheric-rail__label')).toHaveClass('sr-only');
  });
});

function stubRect(element: Element, { left = 0, top = 0, width = 0 }) {
  Object.defineProperties(element, {
    offsetLeft: { configurable: true, value: left },
    offsetTop: { configurable: true, value: top },
    offsetWidth: { configurable: true, value: width },
  });
}

describe('FoldableSplitPane', () => {
  const view = () => render(<FoldableSplitPane primary={<p>one</p>} secondary={<p>two</p>} />);
  const container = () => screen.getByText('one').parentElement!.parentElement!;

  it('stays a single column on expanded web with no fold', () => {
    setFold({ windowSizeClass: 'expanded' });
    view();
    expect(container().style.display).toBe('');
  });

  it('splits two columns around the hinge, measured from its own left edge', () => {
    view();
    stubRect(container(), { left: 100, width: 800 });
    setFold({
      posture: 'book',
      segmentCount: 2,
      hingeRect: { x: 440, y: 0, width: 20, height: 800 },
    });
    expect(container().style.display).toBe('grid');
    expect(container().style.getPropertyValue('--pane-split-start')).toBe('340px');
    expect(container().style.getPropertyValue('--pane-hinge-size')).toBe('20px');
  });

  it('uses equal columns when there is no hinge to line up with', () => {
    setFold({ isNativeCapacitor: true, windowSizeClass: 'medium' });
    view();
    expect(container().style.gridTemplateColumns).toContain('1fr');
  });
});

describe('book pages', () => {
  const bookFold = { posture: 'book' as const, segmentCount: 2, hingeRect: { x: 440, y: 0, width: 20, height: 800 } };

  it('splits a reading page only when half open like a book', () => {
    setFold({ isNativeCapacitor: true, windowSizeClass: 'expanded' });
    render(<FoldableSplitPane bookOnly primary={<p>one</p>} secondary={<p>two</p>} />);
    const container = screen.getByText('one').parentElement!.parentElement!;
    expect(container.style.display).toBe('');

    setFold(bookFold);
    expect(container.style.display).toBe('grid');
  });

  it('puts the player on one page and the instructions on the other, each scrolling', () => {
    render(<TabletopSplitView book top={<p>player</p>} bottom={<input aria-label="steps" />} />);
    const input = screen.getByRole('textbox');
    const container = input.parentElement!.parentElement!;
    stubRect(container, { left: 0, top: 40, width: 880 });

    setFold(bookFold);
    expect(container.style.display).toBe('grid');
    expect(container.style.getPropertyValue('--pane-split-start')).toBe('440px');
    expect(container.style.getPropertyValue('--pane-hinge-size')).toBe('20px');
    expect(screen.getAllByRole('region')).toHaveLength(2);
    expect(input.parentElement!.style.overflowY).toBe('auto');

    setFold({ posture: 'flat', hingeRect: null });
    expect(container.style.display).toBe('');
    expect(screen.getByRole('textbox')).toBe(input);
  });
});

describe('resizable panes', () => {
  const large = { isNativeCapacitor: true, windowSizeClass: 'expanded' as const };
  const view = () =>
    render(<FoldableSplitPane resizable="plan" primary={<p>one</p>} secondary={<p>two</p>} />);
  const container = () => screen.getByText('one').parentElement!.parentElement!;

  afterEach(() => localStorage.clear());

  it('can be resized with the keyboard, within limits, and stays that way', () => {
    setFold(large);
    const first = view();
    const handle = screen.getByRole('separator', { name: 'Resize panels' });
    expect(handle).toHaveAttribute('aria-valuenow', '50');

    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(handle).toHaveAttribute('aria-valuenow', '55');
    expect(container().style.gridTemplateColumns).toBe('minmax(0, 55fr) minmax(0, 45fr)');
    for (let i = 0; i < 10; i++) fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(handle).toHaveAttribute('aria-valuenow', '70');

    first.unmount();
    view();
    expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '70');
  });

  it('keeps the panes mounted when the handle goes away', () => {
    setFold(large);
    view();
    const one = screen.getByText('one');
    setFold({ posture: 'book', segmentCount: 2, hingeRect: { x: 440, y: 0, width: 20, height: 800 } });
    expect(screen.queryByRole('separator')).toBeNull();
    expect(screen.getByText('one')).toBe(one);
  });

  it('has no handle on ordinary web or a single column', () => {
    setFold({ windowSizeClass: 'expanded' });
    view();
    expect(screen.queryByRole('separator')).toBeNull();
  });
});

describe('TabletopSplitView', () => {
  it('puts the controls below a horizontal hinge and keeps them mounted when flat', () => {
    render(<TabletopSplitView top={<p>view</p>} bottom={<input aria-label="reps" />} />);
    const input = screen.getByRole('textbox');
    const container = input.parentElement!.parentElement!;
    stubRect(container, { top: 100, width: 800 });

    setFold({ posture: 'tabletop', hingeRect: { x: 0, y: 440, width: 800, height: 20 } });
    expect(container.style.getPropertyValue('--pane-split-top')).toBe('340px');
    expect(container.style.getPropertyValue('--pane-hinge-height')).toBe('20px');
    expect(input.parentElement!.style.overflowY).toBe('auto');
    expect(input.parentElement!.style.paddingBottom).toBe('8rem');
    const panes = screen.getAllByRole('region');
    expect(panes).toHaveLength(2);
    panes.forEach((pane) => expect(pane).toHaveAttribute('tabindex', '0'));

    setFold({ posture: 'flat', hingeRect: null });
    expect(screen.queryByRole('region')).toBeNull();
    expect(container.style.display).toBe('');
    expect(screen.getByRole('textbox')).toBe(input);
  });
});
