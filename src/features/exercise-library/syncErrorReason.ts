/**
 * Turns the technical message of a failed catalog refresh into one of a few plain reasons the
 * page can show in the user's language. The raw message stays in the console, never on screen.
 */

export type SyncErrorReason =
  | { key: 'http'; code: number }
  | { key: 'timeout' | 'network' | 'incomplete' | 'invalid' | 'unknown' };

export function describeSyncError(message: string | null | undefined): SyncErrorReason | null {
  if (!message) return null;

  const http = message.match(/\bHTTP (\d{3})\b/);
  if (http) return { key: 'http', code: Number(http[1]) };

  if (/abort|timed? ?out|timeout/i.test(message)) return { key: 'timeout' };
  if (/failed to fetch|load failed|network ?error|network request failed/i.test(message)) {
    return { key: 'network' };
  }
  if (/fewer records|page limit/i.test(message)) return { key: 'incomplete' };
  if (/did not pass validation|unexpected wger response shape|pagination url/i.test(message)) {
    return { key: 'invalid' };
  }
  return { key: 'unknown' };
}
