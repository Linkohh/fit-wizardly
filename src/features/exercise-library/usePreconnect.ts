import { useEffect } from 'react';

/**
 * Opens an early connection to another host while the calling screen is open, so
 * its images start sooner. Done here, not in index.html, on purpose: opening the
 * app on any other screen must not contact third parties. The hint is removed when
 * the screen closes, and an existing hint for the same host is left alone.
 */
export function usePreconnect(origin: string | null) {
  useEffect(() => {
    if (!origin) return;
    if (document.head.querySelector(`link[rel="preconnect"][href="${origin}"]`)) return;

    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = origin;
    document.head.appendChild(link);

    return () => link.remove();
  }, [origin]);
}
