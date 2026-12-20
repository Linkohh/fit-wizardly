export function splitInstructions(text: string) {
  const numbered =
    !/\(count \d+\)/i.test(text) && /(?:^|\s)1[.)]\s/u.test(text) && /\s2[.)]\s/u.test(text);
  const separator = numbered ? /\s*[•●▪]\s*|\n+|(?:^|\s)\d{1,2}[.)]\s+/u : /\s*[•●▪]\s*|\n+/u;
  return text
    .trim()
    .split(separator)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Only promote explicit lists. Introductory prose and cautions stay visible in source order. */
export function sourceSteps(description: string) {
  if (!/^\s*(?:[•●▪]|1[.)]\s)/u.test(description)) return [];
  const entries = splitInstructions(description.replace(/:\s*[•●▪]\s*/gu, ': '));
  if (entries.length < 2) return [];
  return entries.map((entry) => {
    const heading = /^([\p{L}][\p{L} ’'-]{0,32}):\s+(.+)$/u.exec(entry);
    if (!heading) return { label: '', text: entry };
    return { label: heading[1], text: heading[2] };
  });
}

export function hasInstructions(text: string) {
  const trimmed = text.trim();
  if (/^view the video to unde(?:r)?stand the exercise[.!]?$/i.test(trimmed)) return false;
  if (
    trimmed ===
    'Custom description created by the Integrated Conditioning routine importer for wger.'
  )
    return false;
  return /\p{L}/u.test(trimmed);
}

function normalizeMarkers(text: string) {
  if (/^-(?=\p{L}|\(1\))/u.test(text) && /\s-\p{L}/u.test(text))
    return text.replace(/(?:^|\s)-(?=\p{L}|\(1\))/gu, '•');
  if (/^\(A\)\s/.test(text) && /\s\(B\)\s/.test(text))
    return text.replace(/(?:^|\s)\([A-Z]\)\s/g, '•');
  return text;
}

export function sourceGuide(description: string) {
  const text = normalizeMarkers(description.trim());
  const listStart = /\(count \d+\)/i.test(text)
    ? -1
    : text.search(/[•●▪]|(?:^|\s)1[.)]\s+(?=.*\s2[.)]\s)/su);
  if (listStart >= 0) {
    const steps = sourceSteps(text.slice(listStart));
    if (steps.length) return { intro: text.slice(0, listStart).trim(), steps };
  }
  return sectionGuide(text) ?? actionGuide(text);
}

// Keep the author's headings, including breathing and safety notes, in their original order.
function sectionGuide(text: string) {
  const headings = [...text.matchAll(/(?:^|(?<=[.!?])\s*)([\p{Lu}][\p{L} ’'-]{1,35}):\s+/gu)];
  if (
    headings.length < 2 ||
    !headings.some((h) =>
      /^(?:setup|starting position|execution|movement|start|phase|the lift|return|step)\b/i.test(
        h[1]
      )
    )
  )
    return null;
  if (/https?:\/\//i.test(text)) return null;
  const steps = headings.map((heading, i) => ({
    label: heading[1],
    text: text.slice((heading.index ?? 0) + heading[0].length, headings[i + 1]?.index).trim(),
  }));
  if (steps.some((step) => !step.text)) return null;
  return { intro: text.slice(0, headings[0].index).trim(), steps };
}

function sourceSentences(text: string) {
  // A URL may contain periods followed by uppercase characters.
  const boundary = /https?:\/\//i.test(text)
    ? /(?<=[.!?])\s+(?=\p{Lu})/u
    : /(?<=[.!?])\s+(?=\p{Lu})|(?<=[a-z]{3}[.!?])(?=[A-Z][a-z])/u;
  return text.split(boundary);
}

export function instructionParagraphs(text: string) {
  const sentences = sourceSentences(text);
  const paragraphs: string[] = [];
  for (const sentence of sentences) {
    const last = paragraphs[paragraphs.length - 1];
    if (last && last.length + sentence.length < 155)
      paragraphs[paragraphs.length - 1] += ' ' + sentence;
    else paragraphs.push(sentence);
  }
  return paragraphs;
}

// Preserve complete source sentences, including qualifications following an action.
// Ambiguous or descriptive text stays as prose rather than inventing a sequence.
const action =
  /^(?:adjust|position the|position a|start with|squat|contract|relax|climb|walk|run|swing|stand|sit|lie|lay|kneel|place|put|hold|grab|grasp|grip|take|start|begin|get into|position your|step|bend|brace|keep|raise|lower|press|pull|push|lift|drive|rotate|extend|bring|return|reverse the movement|repeat|pause|squeeze|inhale|exhale|rest|move|lean|jump|switch|turn|stretch|straighten|slowly|gently|maintain|reach|set up)\b/i;

function actionGuide(description: string) {
  const prose = { intro: '', steps: [] };
  if (/[•●▪]|(?:^|\s)\d+[.)]\s/i.test(description)) return prose;
  const sentences = sourceSentences(description);
  const start = sentences.findIndex((sentence) => action.test(sentence));
  if (start === -1) return prose;
  const steps: { label: string; text: string }[] = [];
  for (const sentence of sentences.slice(start)) {
    const last = steps[steps.length - 1];
    if (last && !action.test(sentence)) last.text += ' ' + sentence;
    else steps.push({ label: '', text: sentence });
  }
  if (steps.length < 2) return prose;
  return { intro: sentences.slice(0, start).join(' '), steps };
}
