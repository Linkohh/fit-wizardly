/**
 * Floating glass navigation: a labelled rail, or an icon pill in a system side
 * strip. Tap a destination, or press and slide along the rail and let go on one;
 * pulling away sideways cancels. The caller decides when it shows and what is in
 * it. Layout lives in the `aetheric-rail` styles in src/index.css.
 */
import { Fragment, memo, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, useTransform, type MotionValue } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LiquidDroplet, lensStyle } from './LiquidDroplet';
import { LiquidGlassLensFilter } from './LiquidGlassLensFilter';
import { LiquidGlassSurface } from './LiquidGlassSurface';
import { computeSlotProximity, createMeasuredNavRailMetrics, createUniformNavRailMetrics } from './liquidGlassNavModel';
import { useGlideSelection, type GlideMeasurement } from './useGlideSelection';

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

/** Where the icon tiles really are, dividers and wrapped labels included. */
function measureRailSlots(list: HTMLElement, itemCount: number): GlideMeasurement {
  const tiles = [...list.querySelectorAll<HTMLElement>('.aetheric-rail__icon')].map((tile) =>
    tile.getBoundingClientRect(),
  );
  // Nothing is laid out, as in JSDOM or a hidden window.
  if (tiles.length === 0 || tiles.some((tile) => tile.height === 0)) {
    return {
      metrics: createUniformNavRailMetrics({ itemCount, tileSizePx: 56, verticalPaddingPx: 8, itemSpacingPx: 4 }),
      sizes: [],
    };
  }

  const top = list.getBoundingClientRect().top - list.scrollTop;
  return {
    metrics: createMeasuredNavRailMetrics(
      tiles.map((tile) => tile.top + tile.height / 2 - top),
      tiles[0].height,
    ),
    sizes: tiles.map((tile) => tile.height),
  };
}

const NavRailIconTile = memo(function NavRailIconTile({
  icon: Icon,
  index,
  highlighted,
  fractionalIndex,
  still,
}: {
  icon: LucideIcon;
  index: number;
  highlighted: boolean;
  fractionalIndex: MotionValue<number>;
  still: boolean;
}) {
  const scale = useTransform(fractionalIndex, (value) =>
    still ? 1 : 1 + 0.08 * computeSlotProximity(value, index),
  );

  return (
    <motion.span
      aria-hidden="true"
      className={cn('aetheric-drawer__nav-icon aetheric-rail__icon', highlighted && 'is-active')}
      style={{ scale }}
    >
      <Icon className="h-5 w-5" />
    </motion.span>
  );
});

export function LiquidGlassNav({ items, isCurrent, placement, strip, 'aria-label': label }: LiquidGlassNavProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const activeRef = useRef<HTMLAnchorElement>(null);
  const activePath = items.find((item) => isCurrent(item.path))?.path;
  const selectedIndex = items.findIndex((item) => item.path === activePath);

  const glide = useGlideSelection({
    axis: 'y',
    count: items.length,
    selectedIndex,
    layoutKey: `${strip} ${placement}`,
    measure: (list) => measureRailSlots(list, items.length),
    // The drop sits over an icon and its label together, a little below the icon.
    dropOffset: (list) => {
      const item = list.querySelector<HTMLElement>('.aetheric-rail__item');
      const tile = item?.querySelector<HTMLElement>('.aetheric-rail__icon');
      if (strip || !item || !tile) return 0;
      const outer = item.getBoundingClientRect();
      const inner = tile.getBoundingClientRect();
      return (outer.top + outer.height / 2 - (inner.top + inner.height / 2)) * 0.8;
    },
    onCommit: (index) => {
      const { path } = items[index];
      if (path !== pathname) navigate(path);
    },
  });
  const { still, filterId, slide, highlighted, shownIndex } = glide;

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
      data-gliding-ready="true"
      // The rail gives its own sound and haptics.
      data-interaction-feedback="explicit"
      className={cn(
        'aetheric-rail',
        strip && 'aetheric-rail--strip',
        placement === 'trailing' && 'aetheric-rail--trailing',
        slide && 'is-sliding',
      )}
      style={lensStyle(filterId)}
      initial={still ? false : { opacity: 0, x: placement === 'leading' ? -8 : 8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: still ? 0 : 0.2 }}
    >
      <LiquidGlassLensFilter filterId={filterId} />
      <div {...glide.listProps} className="aetheric-rail__list">
        {highlighted >= 0 && (
          <>
            <motion.span
              aria-hidden="true"
              className="aetheric-rail__gliding-squircle"
              style={{ y: glide.position, scaleX: glide.stretchX, scaleY: glide.stretchY }}
            />
            <motion.span
              aria-hidden="true"
              className="aetheric-rail__indicator"
              style={{ y: glide.position, scaleY: glide.stretchY }}
            />
          </>
        )}
        {items.map(({ path, label: text, icon, section }, index) => {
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
                data-slide-active={slide && !slide.cancelled && slide.preview === index ? 'true' : undefined}
                onClick={glide.onLinkClick}
                className={cn('aetheric-rail__item liquid-press', current && 'is-active')}
              >
                <NavRailIconTile
                  icon={icon}
                  index={index}
                  highlighted={index === highlighted}
                  fractionalIndex={shownIndex}
                  still={still}
                />
                <span className={cn('aetheric-rail__label', strip && 'sr-only')}>{text}</span>
              </Link>
            </Fragment>
          );
        })}
      </div>
      <LiquidDroplet
        className="aetheric-rail__droplet"
        style={glide.droplet}
        opacity={glide.opacity}
        glintShift={glide.nudge}
      />
    </LiquidGlassSurface>
  );
}
