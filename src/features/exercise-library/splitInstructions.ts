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
  return { intro: steps.length ? intro : '', steps };
}
