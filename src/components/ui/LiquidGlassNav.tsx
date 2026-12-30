/**
 * Floating glass navigation: a labelled rail, or an icon pill in a system side
 * strip. Presentational only; the caller decides when it shows and what is in it.
 * Layout lives in the `aetheric-rail` styles in src/index.css.
 */
import { Fragment, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { useMotionPreferences } from '@/hooks/use-motion-preferences';
import { cn } from '@/lib/utils';
import { LiquidGlassSurface } from './LiquidGlassSurface';

export interface LiquidGlassNavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  /** A divider separates neighbouring items from different sections. */
  section: string;
}

interface LiquidGlassNavProps {
  items: LiquidGlassNavItem[];
  isCurrent: (path: string) => boolean;
  placement: 'leading' | 'trailing';
  /** Icons only, inside the strip the system reserved for side bars. */
  strip: boolean;
  'aria-label': string;
}

export function LiquidGlassNav({ items, isCurrent, placement, strip, 'aria-label': label }: LiquidGlassNavProps) {
  const { shouldReduceMotion } = useMotionPreferences();
  const activeRef = useRef<HTMLAnchorElement>(null);
  const activePath = items.find((item) => isCurrent(item.path))?.path;

  // A short screen scrolls the list; keep the current page in view.
  useEffect(() => {
    activeRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [activePath]);

  return (
    <LiquidGlassSurface
      as={motion.nav}
      variant="pill"
      aria-label={label}
      data-nav-rail={placement}
      className={cn(
        'aetheric-rail',
        strip && 'aetheric-rail--strip',
        placement === 'trailing' && 'aetheric-rail--trailing',
      )}
      initial={shouldReduceMotion ? false : { opacity: 0, x: placement === 'leading' ? -8 : 8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
    >
      <div className="aetheric-rail__list">
        {items.map(({ path, label: text, icon: Icon, section }, index) => {
          const current = path === activePath;

          return (
            <Fragment key={path}>
              {index > 0 && section !== items[index - 1].section && (
                <span role="separator" className="aetheric-drawer__section-line aetheric-rail__divider" />
              )}
              <Link
                to={path}
                ref={current ? activeRef : undefined}
                aria-current={current ? 'page' : undefined}
                title={strip ? text : undefined}
                data-click-feedback-event="navigation"
                className={cn('aetheric-rail__item liquid-press', current && 'is-active')}
              >
                {current && (
                  <motion.span
                    aria-hidden="true"
                    layoutId="aetheric-rail-indicator"
                    className="nav-indicator aetheric-rail__indicator"
                    transition={
                      shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 30 }
                    }
                  />
                )}
                <span aria-hidden="true" className={cn('aetheric-drawer__nav-icon aetheric-rail__icon', current && 'is-active')}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className={cn('aetheric-rail__label', strip && 'sr-only')}>{text}</span>
              </Link>
            </Fragment>
          );
        })}
      </div>
    </LiquidGlassSurface>
  );
}
