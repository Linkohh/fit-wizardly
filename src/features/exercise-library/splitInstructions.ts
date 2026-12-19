export function splitInstructions(text: string) {
  const numbered = /(?:^|\s)1[.)]\s/u.test(text) && /\s2[.)]\s/u.test(text);
  const separator = numbered ? /\s*[•●▪]\s*|\n+|(?:^|\s)\d{1,2}[.)]\s+/u : /\s*[•●▪]\s*|\n+/u;
  return text
    .trim()
    .split(separator)
    .map((part) => part.trim())
    .filter(Boolean);
}
