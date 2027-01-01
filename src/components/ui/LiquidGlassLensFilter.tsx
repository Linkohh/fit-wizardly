/**
 * The bend of light at the rim of the navigation rail's glass droplet: a hidden
 * SVG displacement filter that `backdrop-filter: url(#id)` points at.
 */

const SIZE = 256;
const CORNER_RADIUS = 0.84;
const RIM_WIDTH = 0.26;
/** Any stronger and the labels under the rim smear. */
const BEND = 0.22;
const MAGNIFICATION = 0.05;

/** Used where there is no canvas: a plain left-to-right and top-to-bottom ramp. */
const FALLBACK_MAP =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">' +
      '<radialGradient id="g"><stop offset="0.6" stop-color="#808080"/><stop offset="1" stop-color="#606080"/></radialGradient>' +
      '<rect width="256" height="256" fill="url(#g)"/></svg>',
  );

/**
 * Red and green say how far each pixel is pulled, 128 meaning not at all. The
 * core only magnifies slightly; the bend builds up across the rim.
 */
function drawMeniscusMap(): string {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (!context) return FALLBACK_MAP;

  const image = context.createImageData(SIZE, SIZE);
  const inner = 1 - CORNER_RADIUS;
  for (let y = 0; y < SIZE; y += 1) {
    const v = (y / (SIZE - 1)) * 2 - 1;
    for (let x = 0; x < SIZE; x += 1) {
      const u = (x / (SIZE - 1)) * 2 - 1;
      // Signed distance to a rounded square: negative inside.
      const qx = Math.abs(u) - inner;
      const qy = Math.abs(v) - inner;
      const outsideX = Math.max(qx, 0);
      const outsideY = Math.max(qy, 0);
      const corner = Math.hypot(outsideX, outsideY);
      const distance = corner + Math.min(Math.max(qx, qy), 0) - CORNER_RADIUS;

      let dx = 0;
      let dy = 0;
      if (distance <= 0) {
        const t = Math.min(1, Math.max(0, 1 + distance / RIM_WIDTH));
        const bend = 3 * t ** 3 - 2 * t ** 4;
        // The way out of the shape, reversed to pull pixels from further in.
        const nx = corner > 0 ? outsideX / corner : qx > qy ? 1 : 0;
        const ny = corner > 0 ? outsideY / corner : qx > qy ? 0 : 1;
        dx = -Math.sign(u) * nx * bend * BEND - u * MAGNIFICATION;
        dy = -Math.sign(v) * ny * bend * BEND - v * MAGNIFICATION;
      }

      const offset = (y * SIZE + x) * 4;
      image.data[offset] = 128 + Math.round(Math.min(1, Math.max(-1, dx)) * 127);
      image.data[offset + 1] = 128 + Math.round(Math.min(1, Math.max(-1, dy)) * 127);
      image.data[offset + 2] = 128;
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

let cachedMap: string | undefined;

function getMeniscusMapDataUri(): string {
  cachedMap ??= drawMeniscusMap();
  return cachedMap;
}

export function LiquidGlassLensFilter({ filterId }: { filterId: string }) {
  return (
    <svg aria-hidden="true" width="0" height="0" className="aetheric-rail__svg-defs">
      {/* sRGB, or 128 is not read as "no movement" and the whole picture shifts. */}
      <filter
        id={filterId}
        x="0"
        y="0"
        width="1"
        height="1"
        filterUnits="objectBoundingBox"
        primitiveUnits="objectBoundingBox"
        colorInterpolationFilters="sRGB"
      >
        <feImage href={getMeniscusMapDataUri()} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="0.22" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
