import * as React from "react";

export const MOBILE_BREAKPOINT = 768;
export const TABLET_BREAKPOINT = 1024;

export type ViewportTier = "phone" | "tablet" | "desktop";

export function getViewportTier(width: number): ViewportTier {
  if (width < MOBILE_BREAKPOINT) {
    return "phone";
  }

  if (width < TABLET_BREAKPOINT) {
    return "tablet";
  }

  return "desktop";
}

function readViewportTier(): ViewportTier {
  if (typeof window === "undefined") {
    return "desktop";
  }

  // Ask the same media queries the styles use. On a foldable that has just opened,
  // innerWidth can still hold the closed width with no later event to correct it.
  const atLeast = (width: number) => window.matchMedia?.(`(min-width: ${width}px)`).matches;
  if (atLeast(0)) {
    if (atLeast(TABLET_BREAKPOINT)) return "desktop";
    return atLeast(MOBILE_BREAKPOINT) ? "tablet" : "phone";
  }

  return getViewportTier(window.innerWidth);
}

export function useViewportTier() {
  const [viewportTier, setViewportTier] = React.useState<ViewportTier>(readViewportTier);

  React.useEffect(() => {
    const updateViewportTier = () => {
      setViewportTier(readViewportTier());
    };

    updateViewportTier();
    window.addEventListener("resize", updateViewportTier);
    // A media query changes when the styles switch, whether or not "resize" says so.
    const queries = [MOBILE_BREAKPOINT, TABLET_BREAKPOINT].map((width) =>
      window.matchMedia?.(`(min-width: ${width}px)`)
    );
    queries.forEach((query) => query?.addEventListener?.("change", updateViewportTier));

    return () => {
      window.removeEventListener("resize", updateViewportTier);
      queries.forEach((query) => query?.removeEventListener?.("change", updateViewportTier));
    };
  }, []);

  return viewportTier;
}

export function useIsMobile() {
  return useViewportTier() === "phone";
}

export function useIsTablet() {
  return useViewportTier() === "tablet";
}
