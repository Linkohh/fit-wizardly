import videoCredits from './videoCredits.json';

const videos = new Map(Object.entries(videoCredits));

// These pinned custom editions have the same movement and setup as the source record.
// Never infer an attachment from a similar name or a shared muscle group.
const editions = new Map([
  ['wger:2699', 'wger:12'],
  ['wger:2701', 'wger:92'],
  ['wger:2708', 'wger:366'],
  ['wger:2711', 'wger:543'],
  ['wger:2715', 'wger:475'],
  ['wger:2717', 'wger:1414'],
  ['wger:2720', 'wger:1725'],
]);

export function catalogVideoFor(id: string) {
  const source = editions.get(id) ?? id;
  const credit = videos.get(source);
  if (!credit) return;
  return {
    ...credit,
    url: `https://wger.de/media/exercise-video/${source.slice(5)}/${credit.file}`,
  };
}
