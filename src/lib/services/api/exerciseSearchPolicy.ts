/** Shared by the browser and the server. Keep credentials out of this module. */
export const MAX_EXERCISE_SEARCH_QUERY_LENGTH = 200;
const MIN_ONLINE_QUERY_LENGTH = 3;
const LOCAL_MATCH_TARGET = 5;

export function shouldSearchOnline(query: string, localHits: number): boolean {
  return query.trim().length >= MIN_ONLINE_QUERY_LENGTH && localHits < LOCAL_MATCH_TARGET;
}
