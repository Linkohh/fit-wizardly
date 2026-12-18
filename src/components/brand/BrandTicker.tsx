import { useLayoutEffect, useRef } from 'react';
import { useMotionPreferences } from '@/hooks/use-motion-preferences';
import { useDocumentVisible } from '@/hooks/use-document-visible';
import { cn } from '@/lib/utils';

/** Scroll speed in CSS pixels per second, so the ticker feels the same at every width. */
const TICKER_SPEED_PX_PER_SECOND = 28;
const REPEATS_PER_RUN = 5;

interface BrandTickerProps {
  /** Text to repeat. Defaults to the app name. */
  text?: string;
  /** Pause the motion, for example while a menu is open. */
  paused?: boolean;
  className?: string;
}

/**
 * Endless "Holo Ticker": the app name sliding across the header with a slow
 * light sweep. Size comes from the lane width (container query units), so the
 * unfolded phone and desktop get larger text than the folded phone.
 */
export function BrandTicker({ text = 'FitWizard', paused = false, className }: BrandTickerProps) {
  const { shouldReduceMotion } = useMotionPreferences();
  const isVisible = useDocumentVisible();
  const runRef = useRef<HTMLSpanElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const run = runRef.current;
    const track = trackRef.current;
    if (!run || !track) return;

    const setDuration = () => {
      const width = run.getBoundingClientRect().width;
      if (width > 0) {
        track.style.setProperty('--brand-ticker-duration', `${width / TICKER_SPEED_PX_PER_SECOND}s`);
      }
    };

    setDuration();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(setDuration);
    observer.observe(run);
    return () => observer.disconnect();
  }, [shouldReduceMotion]);

  const items = Array.from({ length: REPEATS_PER_RUN }, (_, index) => (
    <span key={index} className="brand-ticker__item">
      <span className="brand-ticker__text">{text}</span>
      <span className="brand-ticker__star">✦</span>
    </span>
  ));

  return (
    <div className={cn('brand-ticker', className)} data-testid="brand-ticker">
      <span className="sr-only">{text}</span>
      {shouldReduceMotion ? (
        <div aria-hidden="true" className="brand-ticker__inner brand-ticker__inner--static">
          <span className="brand-ticker__text">{text}</span>
        </div>
      ) : (
        <div aria-hidden="true" className="brand-ticker__inner">
          <div
            ref={trackRef}
            className="brand-ticker__track"
            data-paused={paused || !isVisible}
          >
            <span ref={runRef} className="brand-ticker__run">{items}</span>
            <span className="brand-ticker__run">{items}</span>
          </div>
        </div>
      )}
    </div>
  );
}
