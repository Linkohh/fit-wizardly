/**
 * OrbitControls zooms toward the cursor correctly for a wheel, but for a pinch it mixes
 * page and screen coordinates: on a scrolled page the body jumped to the feet. Touch zoom
 * is therefore anchored here, up and down the body.
 */
export function heightAtScreen(
  clientY: number,
  view: { top: number; height: number; targetY: number; distance: number; fov: number },
): number {
  const fromCentre = 0.5 - (clientY - view.top) / view.height;
  return view.targetY + fromCentre * 2 * view.distance * Math.tan((view.fov * Math.PI) / 360);
}

/** The new view centre after the distance changes by `ratio` (new / old) around `anchor`. */
export const zoomAbout = (targetY: number, anchor: number, ratio: number): number =>
  anchor + (targetY - anchor) * ratio;
