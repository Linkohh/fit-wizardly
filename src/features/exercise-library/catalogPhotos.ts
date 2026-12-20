// Key by asset URL so a replacement in a later catalog is eligible for review.
const base = 'https://wger.de/media/exercise-images/';
const excluded = new Set(
  [
    '804/6f4b8bd9-fa05-49de-870b-1f79b595ce89.png', // Pull-up instead of static sloper hang
    '958/95f2bbc4-2f95-476d-a9b8-81b333fe2ef5.png', // Repeats the lead TRX diagram
    '958/dfad24f7-3f6f-497c-8436-7dfd909bca3f.png', // Same diagram again
    '1109/00b0a0bf-c14a-4f13-bb14-62c09030a1aa.png', // Two-arm machine instead of single cable curl
    '1119/9b138ad2-5b80-42a8-bfff-93a960444ffe.png', // Wide grip on a narrow-grip row
    '1748/923a3ff7-c269-49bd-9f03-697151a40f06.jpg', // Inner pads conflict with outward abduction
  ].map((path) => base + path)
);

export function isExcludedPhoto(url: string) {
  return excluded.has(url);
}

// Only additional catalog stills are eligible. Never start a GIF on a slide change.
const still =
  /^https:\/\/wger\.de\/media\/exercise-images\/\d+\/[^/?#\\]+\.(?:png|jpe?g|jfif|webp)$/i;

export function galleryPhotos(primary: string, alternatives: readonly string[]) {
  const extras = Array.isArray(alternatives)
    ? alternatives.filter(
        (url) => typeof url === 'string' && still.test(url) && !isExcludedPhoto(url)
      )
    : [];
  return [...new Set([primary, ...extras])];
}
