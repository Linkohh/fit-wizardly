export function splitInstructions(text: string) {
  const numbered = /(?:^|\s)1[.)]\s/u.test(text) && /\s2[.)]\s/u.test(text);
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

export function sourceGuide(description: string) {
  const bullet = description.search(/[•●▪]/u);
  const intro = bullet > 0 ? description.slice(0, bullet).trim() : '';
  const steps = sourceSteps(intro ? description.slice(bullet) : description);
  if (steps.length) return { intro, steps };
  return { intro: '', steps: actionSteps(description.trim()) };
}

// Preserve complete source sentences, including qualifications following an action.
// Ambiguous or descriptive text stays as prose rather than inventing a sequence.
const action =
  /^(?:stand|sit|lie|lay|kneel|place|put|hold|grab|grasp|grip|take|start|begin|get into|position your|step|bend|brace|keep|raise|lower|press|pull|push|lift|drive|rotate|extend|bring|return|reverse the movement|repeat|pause|squeeze|inhale|exhale|rest|move|lean|jump|switch|turn|stretch|straighten|slowly|gently|maintain|reach|set up)\b/i;

function actionSteps(description: string) {
  if (!action.test(description) || /[•●▪]|(?:^|\s)\d+[.)]\s/i.test(description)) return [];
  // A URL may contain periods followed by uppercase characters.
  const boundary = /https?:\/\//i.test(description)
    ? /(?<=[.!?])\s+(?=[A-Z])/u
    : /(?<=[.!?])\s*(?=[A-Z])/u;
  const sentences = description.split(boundary);
  const steps: { label: string; text: string }[] = [];
  for (const sentence of sentences) {
    const last = steps[steps.length - 1];
    if (last && !action.test(sentence)) last.text += ' ' + sentence;
    else steps.push({ label: '', text: sentence });
  }
  if (steps.length < 2 || steps.some((step) => step.text.length > 260)) return [];
  return steps;
}
