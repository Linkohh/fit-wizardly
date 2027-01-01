/**
 * Which window records changes and syncs them. Android's two windows share the
 * saved upload list, so only one may write it at a time: the first to ask, until
 * it is closed, then the other. Everywhere else there is nothing to share.
 */
import { isSecondWindow } from '@/lib/desktop';
import { getNativePlatform } from '@/lib/platform';
import { reloadOutbox } from '@/lib/sync/outbox';

const LOCK = 'fitwizard-sync-owner';

let turn: Promise<void> | null = null;

/** Resolves when this window has the turn. It never does while the other holds it. */
export function syncTurn(): Promise<void> {
  turn ??= takeTurn();
  return turn;
}

async function takeTurn(): Promise<void> {
  if (getNativePlatform() !== 'android') return;
  // Without Web Locks nothing says the first window has closed, so the second stays out.
  if (!navigator.locks) {
    if (await isSecondWindow()) await new Promise<never>(() => {});
    return;
  }
  await new Promise<void>((granted) => {
    void navigator.locks.request(LOCK, () => {
      granted();
      // Held until the window closes.
      return new Promise<never>(() => {});
    });
  });
  // The other window may have been writing the list while this one waited.
  await reloadOutbox();
}
