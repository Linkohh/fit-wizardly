/** The drop of clear glass that follows a sliding finger. See useGlideSelection. */
import type { CSSProperties } from 'react';
import { motion, type MotionStyle, type MotionValue } from 'framer-motion';
import { cn } from '@/lib/utils';

export function LiquidDroplet({
  className,
  style,
  opacity,
  glintShift,
}: {
  className: string;
  style: MotionStyle;
  opacity: MotionValue<number>;
  /** The glint leans with the drop as it follows the finger sideways. */
  glintShift?: MotionValue<number>;
}) {
  return (
    <motion.div
      aria-hidden="true"
      data-testid="liquid-glass-droplet"
      className={cn('liquid-droplet', className)}
      style={style}
    >
      {/* Opacity sits on the layers: on the wrapper it would blind the glass. */}
      <motion.span className="liquid-droplet__optic" style={{ opacity }} />
      <motion.span className="liquid-droplet__rim" style={{ opacity }} />
      <motion.span className="liquid-droplet__glint" style={{ opacity, x: glintShift }} />
    </motion.div>
  );
}

/** Points the drop's glass at this surface's own lens filter. */
export const lensStyle = (filterId: string) => ({ '--droplet-lens-filter': `url(#${filterId})` }) as CSSProperties;
