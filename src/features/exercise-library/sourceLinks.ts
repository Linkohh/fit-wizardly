/**
 * Removes raw web links that contributors left in exercise text. A sentence that only
 * points at the link ("As shown here: …") goes with it; an instruction stays.
 */
const LINK = /\s*(?:https?:\/\/|www\.)\S+(?:\s+\.(?=\s|$))?/;
const POINTS_AT_LINK = /v[ií]deo|youtube|\blink\b|click here|haz clic|shown here|findest du|DL from/i;
/** An aside about the video inside a real instruction: only the aside goes. */
const VIDEO_ASIDE = /\s+shown in the video(?=\s*:)/i;
/** A heading left with nothing under it once its link lines are gone. */
const EMPTY_HEADING = /\s*(?:Resources|Recursos|Quellen):\s*$/i;

function cleanSentence(sentence: string): string {
  let text = sentence;
  for (let match = LINK.exec(text); match; match = LINK.exec(text)) {
    let before = text.slice(0, match.index);
    const after = text.slice(match.index + match[0].length).trimStart();
    const bullet = /^\s*•\s*/.exec(before)?.[0] ?? '';
    const words = before.slice(bullet.length).replace(VIDEO_ASIDE, '');
    before = bullet + words;
    if (POINTS_AT_LINK.test(words)) before = '';
    else if (/:\s*$/.test(words)) before = before.replace(/\s*:\s*$/, '.');
    else before = before.replace(/\s*[-–]\s*$/, '');
    text = before && after ? `${before} ${after}` : before || after;
  }
  return text;
}

export function stripSourceLinks(value: string): string {
  if (!LINK.test(value)) return value;
  // Keep each separator so untouched sentences, bullets and lines survive as written.
  const parts = value.split(/((?<=[.!?])\s+|\n+|\s+(?=•))/);
  let result = '';
  let separator = '';
  for (let index = 0; index < parts.length; index += 2) {
    const sentence = cleanSentence(parts[index]).trim();
    if (sentence) result += (result ? separator : '') + sentence;
    // After a dropped sentence, a line break wins over a space.
    const next = parts[index + 1] ?? '';
    separator = sentence || !separator.includes('\n') ? next : separator;
  }
  return result.replace(EMPTY_HEADING, '').trim();
}
