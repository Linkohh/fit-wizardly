import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { INITIAL_FOLDABLE_STATE, useFoldableStore } from '@/stores/useFoldableStore';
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

describe('AdaptiveNavigationShell', () => {
  it('leaves ordinary web unchanged', () => {
    renderShell();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('shows four tabs plus More on a compact native app', () => {
    setFold({ isNativeCapacitor: true });
    renderShell();

    const nav = screen.getByRole('navigation');
    expect(nav.querySelectorAll('a')).toHaveLength(4);
    expect(nav).not.toHaveAttribute('data-nav-rail');
    expect(root.style.getPropertyValue('--app-shell-bottom-nav-offset')).not.toBe('');

    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByRole('dialog').querySelectorAll('a').length).toBeGreaterThan(0);
  });

  it.each(['/onboarding', '/wizard', '/workout/abc/0'])('is hidden on %s', (path) => {
    setFold({ isNativeCapacitor: true });
    renderShell(path);
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('moves to a rail on the side the system chose, without remounting content', () => {
    renderShell();
    const input = screen.getByRole('textbox');

    setFold({ barPlacement: 'trailing' });
    expect(screen.getByRole('navigation')).toHaveAttribute('data-nav-rail', 'trailing');
    expect(root.style.getPropertyValue('--app-shell-nav-trailing')).not.toBe('');
    expect(root.style.getPropertyValue('--app-shell-nav-leading')).toBe('');

    setFold({ barPlacement: 'bottom', isNativeCapacitor: true, windowSizeClass: 'expanded' });
    expect(screen.getByRole('navigation')).toHaveAttribute('data-nav-rail', 'leading');
    expect(screen.getByRole('textbox')).toBe(input);
  });
});

describe('AdaptiveNavigationShell in the system bar strip', () => {
  it('sits inside the safe area as icons, without adding to it', () => {
    setFold({ barPlacement: 'trailing', barInset: 84 });
    renderShell();

    expect(root.style.getPropertyValue('--app-shell-nav-trailing')).toBe(
      'max(5rem, env(safe-area-inset-right, 0px))',
    );
    const link = screen.getByRole('link', { name: 'Home' });
    expect(link).toHaveAttribute('title', 'Home');
    expect(link.querySelector('span')).toHaveClass('sr-only');
    expect(root.dataset.appRail).toBe('trailing');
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
