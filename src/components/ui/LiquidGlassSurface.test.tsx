import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LiquidGlassRim, LiquidGlassSurface } from './LiquidGlassSurface';

describe('LiquidGlassSurface', () => {
  it('renders glass around its content, with a rim hidden from assistive technology', () => {
    render(<LiquidGlassSurface data-testid="glass">Menu</LiquidGlassSurface>);
    const glass = screen.getByTestId('glass');

    expect(glass.tagName).toBe('DIV');
    expect(glass).toHaveClass('liquid-glass', 'liquid-glass-panel');
    expect(glass).toHaveTextContent('Menu');
    expect(glass.querySelector('.liquid-specular-rim')).toHaveAttribute('aria-hidden', 'true');
  });

  it.each([
    ['pill', 'liquid-glass-pill'],
    ['bar', 'liquid-glass-bar'],
  ] as const)('shapes the %s variant', (variant, className) => {
    render(<LiquidGlassSurface data-testid="glass" variant={variant} />);

    expect(screen.getByTestId('glass')).toHaveClass('liquid-glass', className);
  });

  it('renders as another element and passes its props and ref through', () => {
    const ref = createRef<HTMLElement>();
    render(<LiquidGlassSurface as="nav" ref={ref} aria-label="App sections" className="extra" />);
    const nav = screen.getByRole('navigation', { name: 'App sections' });

    expect(nav).toHaveClass('liquid-glass', 'extra');
    expect(ref.current).toBe(nav);
  });

  it('offers the rim on its own for panels that are drawn elsewhere', () => {
    const { container } = render(<LiquidGlassRim />);

    expect(container.firstChild).toHaveClass('liquid-specular-rim');
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });
});
