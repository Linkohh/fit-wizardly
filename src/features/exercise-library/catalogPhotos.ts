// Key by asset URL so a replacement in a later catalog is eligible for review.
const base = 'https://wger.de/media/exercise-images/';
const excluded = new Set(
  [
    '804/6f4b8bd9-fa05-49de-870b-1f79b595ce89.png', // Pull-up instead of static sloper hang
    '958/95f2bbc4-2f95-476d-a9b8-81b333fe2ef5.png', // Repeats the lead TRX diagram
    '958/dfad24f7-3f6f-497c-8436-7dfd909bca3f.png', // Same diagram again
    '1109/00b0a0bf-c14a-4f13-bb14-62c09030a1aa.png', // Two-arm machine instead of single cable curl
    '1119/9b138ad2-5b80-42a8-bfff-93a960444ffe.png', // Wide grip on a narrow-grip row
    '1637/a1fbe83a-a3e5-49f6-a2c2-5d5b533c2be8.png', // Kneeling pull instead of chest-supported row
    '1748/923a3ff7-c269-49bd-9f03-697151a40f06.jpg', // Inner pads conflict with outward abduction
    // Repeated illustration
    '50/60c68ac5-70c7-4ed6-bfc1-99bed63a472a.jpg',
    '50/69b519d8-4861-4bb1-b504-3887aa30e7d8.png',
    // Repeated illustration
    '203/2ab30113-4e08-4d39-9d23-d901ce2c0971.jpeg',
    // Repeated illustration
    '349/8dc5ad63-a93a-496f-9473-ac414236e58d.png',
    '349/7359ab6a-72a4-4ed8-b7da-35d57aaa2199.png',
    '349/d74d171e-d39a-4c13-bbcd-6821bc94d424.png',
    // Repeated illustration
    '456/c51d875b-0c07-495e-a7cf-08893a9f125d.jpg',
    '456/93716d06-c378-49b8-820a-8bf3e1d7e45c.jpg',
    '456/b8f007b1-d43f-416d-a44b-fb3c15291414.jpg',
    // Repeated plank, abdominal exercise and unrelated table
    '458/902e6836-394e-458b-b94e-101d714294e2.png',
    '458/d1ca4a79-f299-4e70-a391-3e9526c3b141.png',
    '458/b180ce8b-a2c2-40da-924f-998d97aebb63.png',
    '458/167db646-9acb-4426-a383-c7e7dc92e3ec.png',
    '458/e13f92a4-69ae-4043-ae1f-70f155a53024.png',
    '458/bce9a15d-d080-4fb0-bc30-f80778b38793.png',
    '458/2c43d623-5898-4669-b5f8-eb3e1c38cd29.png',
    '458/122735cf-f940-4de8-aa30-49a1da148319.png',
    // Repeated illustration
    '16/Incline-press-2.png',
    // Free weights conflict with machine setup
    '622/9a429bd0-afd3-4ad0-8043-e9beec901c81.jpeg',
    '622/d6d57067-97de-462e-a8bb-15228d730323.jpeg',
    '622/0705bc22-fadd-4c19-9c94-649a0b1f927f.jpeg',
    // Low cable instead of a Smith bar
    '691/297d4ce1-7e9e-4adb-8f5c-7d54054be885.jpg',
    '691/72bb8231-8994-453f-8a3f-85b061dcffb8.jpg',
    '691/141711a2-58dc-47f7-b30c-968256953198.jpg',
    // Repeated illustration
    '1022/eef8fb9d-ae72-4e23-81da-4d62f2734332.jpg',
    // Two logos and a standing rollout instead of kneeling
    '1573/a9ab402b-61ef-4d60-b91a-df52bf7f41a9.jpg',
    '1573/662db55d-68d0-4297-8215-3dcf6c21c778.jpg',
    '1573/b8efea91-8fcb-4926-82a9-76c62b16925f.jpg',
    // Overhand pull-up instead of neutral handles
    '1738/0529acdf-ede8-42a2-a3e5-8d0c57b7a0e1.jpg',
    // Repeated illustration
    '2494/2213ff47-94e8-4884-919f-5af8a2fe9c0f.png',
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
