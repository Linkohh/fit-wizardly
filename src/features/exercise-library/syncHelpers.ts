import type { ExerciseLibraryRecord } from './types';

/**
 * Runs `worker` over `items` with at most `limit` in flight, and returns the
 * results in the order of `items` (not the order they finish). After the first
 * failure no new work is started, and the returned promise rejects with that error.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  let failed = false;

  const runners = Array.from({ length: Math.min(Math.max(limit, 1), items.length) }, async () => {
    while (!failed) {
      const index = nextIndex++;
      if (index >= items.length) return;
      try {
        results[index] = await worker(items[index], index);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  });

  await Promise.all(runners);
  return results;
}

/** Deep equality for plain JSON values (what a record is made of). */
function jsonEqual(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null) return false;

  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
    return left.every((item, index) => jsonEqual(item, right[index]));
  }

  const leftKeys = Object.keys(left);
  if (leftKeys.length !== Object.keys(right).length) return false;
  return leftKeys.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(right, key) &&
      jsonEqual((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key])
  );
}

/** Two records are the same exercise content, whenever they were synced. */
function sameContent(left: ExerciseLibraryRecord, right: ExerciseLibraryRecord): boolean {
  return jsonEqual({ ...left, lastSyncedAt: null }, { ...right, lastSyncedAt: null });
}

/**
 * After a refresh, keep the existing object for every record whose content did not
 * change. Cards and memoized lists then see the same objects and do not re-render
 * or remount (no jump while the user scrolls). When nothing changed at all, the
 * very same array comes back, so subscribers see no change.
 */
export function reuseUnchangedRecords(
  previous: readonly ExerciseLibraryRecord[],
  next: readonly ExerciseLibraryRecord[]
): readonly ExerciseLibraryRecord[] {
  if (previous.length === 0) return next;

  const previousById = new Map(previous.map((record) => [record.id, record]));
  const merged = next.map((record) => {
    const existing = previousById.get(record.id);
    return existing && sameContent(existing, record) ? existing : record;
  });

  const identical = merged.length === previous.length && merged.every((record, index) => record === previous[index]);
  return identical ? previous : merged;
}

/**
 * Resolves when the browser is idle (or after `timeoutMs`), so a heavy state swap
 * does not land in the middle of a scroll or a keystroke. Where requestIdleCallback
 * does not exist (Safari), it resolves at once.
 */
export function whenIdle(timeoutMs = 2000): Promise<void> {
  if (typeof requestIdleCallback !== 'function') return Promise.resolve();
  return new Promise((resolve) => {
    requestIdleCallback(() => resolve(), { timeout: timeoutMs });
  });
}
