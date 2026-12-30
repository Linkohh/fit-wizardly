import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_FOLDABLE_STATE, useFoldableStore } from '@/stores/useFoldableStore';
import { useTrainerStore } from '@/stores/trainerStore';
import { AdaptiveNavigationShell } from '../AdaptiveNavigationShell';
import { FoldableSplitPane } from '../FoldableSplitPane';
import { TabletopSplitView } from '../TabletopSplitView';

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
  afterEach(() => {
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
