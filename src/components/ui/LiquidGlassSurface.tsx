/**
 * Lit violet glass for floating navigation. Never for reading content, and never
 * glass on glass. The look lives in the `liquid-*` utilities in src/index.css.
 */
import type { ComponentPropsWithRef, ElementType, ReactNode } from 'react';
import { cn } from '@/lib/utils';

const VARIANT_CLASSES = {
  /** Small floating controls. */
  pill: 'liquid-glass-pill',
  /** Surfaces that hold text, so their tint is denser. */
  panel: 'liquid-glass-panel',
  /** Bars that content scrolls under: denser once `data-scrolled` is true. */
  bar: 'liquid-glass-bar',
} as const;

/** The light catching the edge. A layer of its own, so it never claims a host's pseudo-elements. */
export function LiquidGlassRim({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('liquid-specular-rim', className)} />;
}

type LiquidGlassSurfaceProps<T extends ElementType> = {
  as?: T;
  variant?: keyof typeof VARIANT_CLASSES;
  className?: string;
  children?: ReactNode;
} & Omit<ComponentPropsWithRef<T>, 'as' | 'variant' | 'className' | 'children'>;

export function LiquidGlassSurface<T extends ElementType = 'div'>({
  as,
  variant = 'panel',
  className,
  children,
  ...props
}: LiquidGlassSurfaceProps<T>) {
  const Component: ElementType = as ?? 'div';

  return (
    <Component className={cn('liquid-glass', VARIANT_CLASSES[variant], className)} {...props}>
      <LiquidGlassRim />
      {children}
    </Component>
  );
}
