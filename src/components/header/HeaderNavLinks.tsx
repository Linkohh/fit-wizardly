/**
 * The wide header's destinations: the navigation rail laid on its side. Click
 * one, or press and slide along them and let go; pulling down off them cancels.
 */
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, useTransform } from 'framer-motion';
import { LiquidDroplet, lensStyle } from '@/components/ui/LiquidDroplet';
import { LiquidGlassLensFilter } from '@/components/ui/LiquidGlassLensFilter';
import type { LiquidGlassNavItem } from '@/components/ui/LiquidGlassNav';
import {
  createMeasuredNavRailMetrics,
  createUniformNavRailMetrics,
} from '@/components/ui/liquidGlassNavModel';
import { useGlideSelection, type GlideMeasurement } from '@/components/ui/useGlideSelection';
import { cn } from '@/lib/utils';

/** The drop reaches this far past a link's two ends. */
const DROP_OVERHANG_PX = 6;

function measureLinks(list: HTMLElement, itemCount: number): GlideMeasurement {
  const links = [...list.querySelectorAll<HTMLElement>('.header-glide__link')].map((link) =>
    link.getBoundingClientRect(),
  );
  // Nothing is laid out: JSDOM, or a window too narrow to show the links.
  if (links.length === 0 || links.some((link) => link.width === 0)) {
    return {
      metrics: createUniformNavRailMetrics({ itemCount, tileSizePx: 100, verticalPaddingPx: 0, itemSpacingPx: 4 }),
      sizes: Array.from({ length: itemCount }, () => 100),
    };
  }

  const left = list.getBoundingClientRect().left;
  return {
    metrics: createMeasuredNavRailMetrics(
      links.map((link) => link.left + link.width / 2 - left),
      links[0].height,
    ),
    sizes: links.map((link) => link.width),
  };
}

export function HeaderNavLinks({
  items,
  isCurrent,
  'aria-label': label,
}: {
  items: LiquidGlassNavItem[];
  isCurrent: (path: string) => boolean;
  'aria-label': string;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const selectedIndex = items.findIndex((item) => isCurrent(item.path));

  const glide = useGlideSelection({
    axis: 'x',
    count: items.length,
    selectedIndex,
    // A change of language changes every width.
    layoutKey: items.map((item) => item.label).join('|'),
    measure: (list) => measureLinks(list, items.length),
    onCommit: (index) => {
      const { path } = items[index];
      if (path !== pathname) navigate(path);
    },
  });
  const dropWidth = useTransform(glide.size, (width) => width + DROP_OVERHANG_PX * 2);

  return (
    <nav
      role="navigation"
      aria-label={label}
      // The links give their own sound and haptics.
      data-interaction-feedback="explicit"
      className={cn('header-inline-nav header-glide hidden xl:flex', glide.slide && 'is-sliding')}
      style={lensStyle(glide.filterId)}
    >
      <LiquidGlassLensFilter filterId={glide.filterId} />
      <div {...glide.listProps} className="header-glide__list">
        {glide.highlighted >= 0 && (
          <>
            <motion.span
              aria-hidden="true"
              className="header-glide__pill"
              style={{ x: glide.position, width: glide.size, scaleX: glide.stretchX, scaleY: glide.stretchY }}
            />
            <motion.span
              aria-hidden="true"
              className="header-glide__indicator"
              style={{ x: glide.position, scaleX: glide.stretchX }}
            />
          </>
        )}
        {items.map(({ path, label: text }, index) => (
          <Link
            key={path}
            to={path}
            aria-current={index === selectedIndex ? 'page' : undefined}
            data-click-feedback-event="navigation"
            data-slide-active={
              glide.slide && !glide.slide.cancelled && glide.slide.preview === index ? 'true' : undefined
            }
            onClick={glide.onLinkClick}
            className={cn('header-glide__link touch-target', index === glide.highlighted && 'is-highlighted')}
          >
            {text}
          </Link>
        ))}
      </div>
      <LiquidDroplet
        className="header-glide__droplet"
        style={{ ...glide.droplet, width: dropWidth }}
        opacity={glide.opacity}
      />
    </nav>
  );
}
