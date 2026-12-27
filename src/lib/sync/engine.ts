import { appStorage } from '@/lib/storage/appStorage';
import { supabase } from '@/lib/supabase';
import {
  clearOutboxEntry,
  countPendingChanges,
  flushOutboxWrites,
  getOutboxEntries,
  loadOutbox,
  markDirty,
  rebaseOutboxEntry,
  type OutboxEntry,
} from '@/lib/sync/outbox';
import { getRegisteredCollections } from '@/lib/sync/registry';
import { syncStateStore } from '@/lib/sync/status';
import type { SyncClient, SyncCollection, SyncResult, SyncRow } from '@/lib/sync/types';

/**
 * Cloud sync engine (contract #5; roadmap 1.4). For each registered collection:
 *
 * 1. **Pull** rows changed since the last pull (`updated_at >= cursor`).
 * 2. **Merge** per record: the newer `updated_at` wins; a tombstone
 *    (`deleted_at`) beats any edit older than itself; a local delete beats any
 *    remote edit older than itself.
 * 3. **Push** the outbox: upsert changed items, set `deleted_at` for deleted ones.
 *
 * `updated_at` on the server is set by the server's own clock (trigger), so
 * local edit times are compared against server times; small clock skew only
 * matters when the same record is edited on two devices within seconds.
 *
 * The next pull also returns this device's own uploads, stamped with the time
 * the server saved them. That can be later than an edit made here while the
 * upload was on its way (or on a device whose clock is slow), so the engine
 * remembers a fingerprint of what it last sent, and which records it has already
 * merged at the cursor, and never treats either as somebody else's newer edit.
 */

export const CURSOR_STORAGE_KEY = 'fitwizard-sync-cursor';
const PAGE_SIZE = 500;
const UPSERT_BATCH_SIZE = 200;

interface CursorState {
  userId: string;
  cursors: Record<string, string>;
  /** Per table: record key to a fingerprint of the version this device last sent, until a pull returns that record. */
  sent: Record<string, Record<string, string>>;
  /** Per table: the records already merged at the cursor's time. The next pull returns them again. */
  atCursor: Record<string, string[]>;
  /** Tables whose device-only records have been queued, so their first upload isn't repeated. */
  initialized: string[];
}

async function readCursorState(userId: string): Promise<CursorState> {
  const empty: CursorState = { userId, cursors: {}, sent: {}, atCursor: {}, initialized: [] };
  const raw = await appStorage.getItem(CURSOR_STORAGE_KEY);
  if (!raw) return empty;
  try {
    const saved = JSON.parse(raw) as Partial<CursorState>;
    // A different account must start from scratch.
    if (saved.userId !== userId) return empty;
    return {
      userId,
      cursors: saved.cursors && typeof saved.cursors === 'object' ? saved.cursors : {},
      // Missing in state saved by 1.3.0 and earlier.
      sent: saved.sent && typeof saved.sent === 'object' ? saved.sent : {},
      atCursor: saved.atCursor && typeof saved.atCursor === 'object' ? saved.atCursor : {},
      initialized: Array.isArray(saved.initialized) ? saved.initialized : [],
    };
  } catch {
    return empty;
  }
}

async function writeCursorState(state: CursorState): Promise<void> {
  await appStorage.setItem(CURSOR_STORAGE_KEY, JSON.stringify(state));
}

/** JSON with sorted keys: Postgres JSONB doesn't keep key order. */
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    inner && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : inner,
  );
}

/** Small non-cryptographic hash (cyrb53), so the content itself isn't stored twice. */
function hash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * Identifies a row's content. Sent and pulled rows both go through fromRow()
 * and toRow(), so server-side formatting and added columns make no difference.
 * Returns null when the row can't be read.
 */
function fingerprint<T>(collection: SyncCollection<T>, row: object, userId: string): string | null {
  try {
    const plain = JSON.parse(JSON.stringify(row)) as SyncRow;
    return hash(stableJson(collection.toRow(collection.fromRow({ ...plain, updated_at: '' }), userId)));
  } catch {
    return null;
  }
}

/** The fingerprint of a delete this device sent: the time it wrote as `deleted_at`. */
function deletePrint(deletedAt: string): string {
  return `deleted:${toTime(deletedAt)}`;
}

function toTime(value: string | null | undefined): number {
  if (!value) return 0;
  const time = Date.parse(value);
  return Number.isNaN(time) ? 0 : time;
}

async function pullRows(client: SyncClient, table: string, userId: string, cursor: string | undefined): Promise<SyncRow[]> {
  const rows: SyncRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    let query = client.from(table).select('*').eq('user_id', userId);
    if (cursor) query = query.gte('updated_at', cursor);
    const { data, error } = await query.order('updated_at', { ascending: true }).range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`pull ${table}: ${error.message}`);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

/**
 * The local key of a deleted row, without reading its content. Keyed tables use
 * the key column ('id', 'day'). One-row-per-user tables (keyColumn null) have a
 * single local item, so its key is the one. Returns null when there's nothing
 * to match (no key, or no local copy of a one-row table).
 */
function keyOfTombstone<T>(collection: SyncCollection<T>, row: SyncRow, byKey: Map<string, T>): string | null {
  if (collection.keyColumn) {
    const value = row[collection.keyColumn];
    return typeof value === 'string' && value.length > 0 ? value : null;
  }
  const first = byKey.keys().next();
  return first.done ? null : first.value;
}

/** Applies pulled rows to local items. Returns the number of local changes and the keys the cloud sent. */
function mergeRows<T>(
  collection: SyncCollection<T>,
  rows: SyncRow[],
  { state, cursor, preferRemote }: { state: CursorState; cursor: string | undefined; preferRemote: boolean },
): { changes: number; remoteKeys: Set<string> } {
  const remoteKeys = new Set<string>();
  const byKey = new Map<string, T>();
  for (const item of collection.readLocal()) byKey.set(collection.key(item), item);
  const pending = getOutboxEntries(collection.table);
  const sent = state.sent[collection.table] ?? {};
  const merged = new Set(state.atCursor[collection.table] ?? []);
  let changes = 0;

  for (const row of rows) {
    // A tombstone's content may be wiped on the server (migration 009, DEBT-097),
    // so it's keyed from its key column, never parsed. Content is only read for
    // live rows.
    let remoteItem: T | null = null;
    let key: string;
    if (row.deleted_at) {
      const tombstoneKey = keyOfTombstone(collection, row, byKey);
      if (tombstoneKey === null) continue;
      key = tombstoneKey;
    } else {
      try {
        remoteItem = collection.fromRow(row);
      } catch (error) {
        console.error(`[FitWizard] Skipping a malformed ${collection.table} row.`, error);
        continue;
      }
      key = collection.key(remoteItem);
    }
    remoteKeys.add(key);
    const local = byKey.get(key);
    // First upload: for a record the cloud already has, the cloud copy wins even
    // over a pending local edit (for example a guest's achievements must not
    // overwrite the account's on a second device).
    if (preferRemote && pending[key]) clearOutboxEntry(collection.table, key, pending[key]);
    const entry: OutboxEntry | undefined = preferRemote ? undefined : pending[key];
    const remoteTime = toTime(row.updated_at);
    const localTime = local ? toTime(collection.getUpdatedAt(local)) : 0;

    // Not news: a version merged by the last pull, or this device's own upload or
    // delete coming back. The unsent change was made on top of it, so it stays.
    if (entry) {
      const isMerged = cursor !== undefined && row.updated_at === cursor && merged.has(key);
      const isOwn =
        sent[key] !== undefined &&
        sent[key] === (row.deleted_at ? deletePrint(row.deleted_at) : fingerprint(collection, row, state.userId));
      if (isMerged || isOwn) {
        rebaseOutboxEntry(collection.table, key, Math.max(remoteTime, toTime(row.deleted_at)));
        continue;
      }
    }

    if (row.deleted_at) {
      const deletedTime = toTime(row.deleted_at);
      const localEditIsNewer = entry && !entry.deleted && toTime(entry.at) > deletedTime;
      if (local && !localEditIsNewer) {
        byKey.delete(key);
        changes += 1;
      }
      if (!localEditIsNewer && entry) clearOutboxEntry(collection.table, key, entry);
      continue;
    }
    if (remoteItem === null) continue; // unreachable: only tombstones skip parsing

    if (entry?.deleted) {
      // Deleted here; a remote edit made after that deletion brings it back.
      if (remoteTime > toTime(entry.at)) {
        byKey.set(key, remoteItem);
        clearOutboxEntry(collection.table, key, entry);
        changes += 1;
      }
      continue;
    }

    if (!local) {
      byKey.set(key, remoteItem);
      changes += 1;
      continue;
    }

    if (remoteTime > localTime && !(entry && toTime(entry.at) > remoteTime)) {
      byKey.set(key, remoteItem);
      if (entry) clearOutboxEntry(collection.table, key, entry);
      changes += 1;
    } else if (localTime > remoteTime && !entry) {
      // Edited here without being marked (older data): push it.
      markDirty(collection.table, key);
    }
  }

  if (changes > 0) collection.writeLocal([...byKey.values()]);
  return { changes, remoteKeys };
}

/**
 * First upload from a device (Lane E Day 6): after the pull, queue the local
 * records the cloud didn't send. Records the cloud has keep the cloud copy
 * (merged above); only data that exists solely on this device is uploaded.
 */
function markLocalOnlyDirty<T>(collection: SyncCollection<T>, remoteKeys: Set<string>): void {
  const pending = getOutboxEntries(collection.table);
  for (const item of collection.readLocal()) {
    const key = collection.key(item);
    if (!remoteKeys.has(key) && !pending[key]) markDirty(collection.table, key);
  }
}

/** Records what a pull has dealt with: which rows sit at the new cursor, and which sent versions have come back. */
function rememberPull<T>(collection: SyncCollection<T>, rows: SyncRow[], remoteKeys: Set<string>, state: CursorState): void {
  const { table } = collection;
  const cursor = state.cursors[table];
  const keys = rows
    .filter((row) => row.updated_at === cursor)
    // One-row tables: the row belongs to the single local key.
    .flatMap((row) => (collection.keyColumn ? [String(row[collection.keyColumn])] : [...remoteKeys]));
  // Nothing pulled leaves the cursor, and what is known about it, as it was.
  if (rows.length > 0) state.atCursor[table] = keys;
  const sent = state.sent[table] ?? {};
  state.sent[table] = Object.fromEntries(Object.entries(sent).filter(([key]) => !remoteKeys.has(key)));
}

/** Pushes the collection's outbox. Returns how many changes were sent. */
async function pushChanges<T>(client: SyncClient, collection: SyncCollection<T>, state: CursorState): Promise<number> {
  const { userId } = state;
  const sent = (state.sent[collection.table] ??= {});
  const entries = Object.entries(getOutboxEntries(collection.table));
  if (entries.length === 0) return 0;

  const localByKey = new Map<string, T>();
  for (const item of collection.readLocal()) localByKey.set(collection.key(item), item);

  let pushed = 0;
  const upserts: Array<{ key: string; entry: OutboxEntry; row: Omit<SyncRow, 'updated_at'> }> = [];

  for (const [key, entry] of entries) {
    if (entry.deleted) {
      sent[key] = deletePrint(entry.at);
      await writeCursorState(state);
      // One-row-per-user tables (keyColumn null) are identified by user_id alone.
      let deletion = client.from(collection.table).update({ deleted_at: entry.at }).eq('user_id', userId);
      if (collection.keyColumn) deletion = deletion.eq(collection.keyColumn, key);
      const { error } = await deletion;
      if (error) throw new Error(`delete ${collection.table}/${key}: ${error.message}`);
      clearOutboxEntry(collection.table, key, entry);
      pushed += 1;
      continue;
    }

    const item = localByKey.get(key);
    if (!item) {
      // Marked as changed but no longer here and not marked deleted: nothing to send.
      clearOutboxEntry(collection.table, key, entry);
      continue;
    }
    upserts.push({ key, entry, row: { ...collection.toRow(item, userId), deleted_at: null } });
  }

  for (let start = 0; start < upserts.length; start += UPSERT_BATCH_SIZE) {
    const batch = upserts.slice(start, start + UPSERT_BATCH_SIZE);
    // Saved before sending: the upload can succeed even if its reply never arrives or the app is closed.
    for (const change of batch) {
      const print = fingerprint(collection, change.row, userId);
      if (print === null) delete sent[change.key];
      else sent[change.key] = print;
    }
    await writeCursorState(state);
    const { error } = await client
      .from(collection.table)
      .upsert(batch.map((change) => change.row), { onConflict: collection.onConflict });
    if (error) throw new Error(`upsert ${collection.table}: ${error.message}`);
    for (const change of batch) clearOutboxEntry(collection.table, change.key, change.entry);
    pushed += batch.length;
  }

  return pushed;
}

/**
 * How many changes on this device aren't in the account yet. Before the first
 * upload has run for a collection that includes records nothing was queued for
 * (saved as a guest or before sync existed).
 */
export async function countNotBackedUp(userId: string, options: { firstUploadPending: boolean }): Promise<number> {
  await loadOutbox();
  let count = countPendingChanges();
  if (!options.firstUploadPending) return count;
  const { initialized } = await readCursorState(userId);
  for (const collection of getRegisteredCollections()) {
    if (initialized.includes(collection.table)) continue;
    const pending = getOutboxEntries(collection.table);
    count += collection.readLocal().filter((item) => !pending[collection.key(item)] && !collection.isEmpty?.(item)).length;
  }
  return count;
}

let running: Promise<SyncResult> | null = null;

/** Resolves when the sync in progress (if any) has finished. Used before erasing the device at sign-out. */
export async function waitForRunningSync(): Promise<void> {
  if (running) await running.catch(() => undefined);
}

/**
 * Syncs every registered collection for the signed-in user. Calls made while
 * a sync is running share it. One collection failing doesn't stop the others.
 */
export interface SyncOptions {
  /** Tests only. */
  client?: SyncClient;
  /**
   * First sync of this device for this account: also upload local records the
   * cloud doesn't have (data saved as a guest or before sync existed). Done once
   * per collection, so repeating it after a partial failure is safe: a collection
   * that got through syncs normally and keeps edits made since.
   */
  uploadLocalOnly?: boolean;
}

export function syncAll(userId: string, options: SyncOptions = {}): Promise<SyncResult> {
  if (running) return running;

  // The generated Database types can't express "any table by name"; the
  // engine only uses the methods declared on SyncClient.
  const client = options.client ?? (supabase as unknown as SyncClient);

  running = (async () => {
    syncStateStore.setState({ running: true });
    const result: SyncResult = { pulled: 0, pushed: 0, failed: 0 };
    const errors: string[] = [];

    try {
      await loadOutbox();
      const state = await readCursorState(userId);
      const { cursors } = state;

      for (const collection of getRegisteredCollections()) {
        try {
          // A first upload pulls everything, so "the cloud didn't send it" really
          // means the cloud doesn't have it (an earlier attempt may have left a cursor).
          const firstUpload = options.uploadLocalOnly === true && !state.initialized.includes(collection.table);
          const cursor = firstUpload ? undefined : cursors[collection.table];
          const rows = await pullRows(client, collection.table, userId, cursor);
          const { remoteKeys } = mergeRows(collection, rows, { state, cursor, preferRemote: firstUpload });
          if (firstUpload) {
            markLocalOnlyDirty(collection, remoteKeys);
            // The queue must be on the device before the collection counts as done.
            await flushOutboxWrites();
            state.initialized.push(collection.table);
          }
          result.pulled += rows.length;
          const newest = rows.reduce<string | undefined>(
            (latest, row) => (!latest || toTime(row.updated_at) > toTime(latest) ? row.updated_at : latest),
            cursors[collection.table],
          );
          if (newest) cursors[collection.table] = newest;
          rememberPull(collection, rows, remoteKeys, state);
          await writeCursorState(state);
          result.pushed += await pushChanges(client, collection, state);
        } catch (error) {
          result.failed += 1;
          errors.push(error instanceof Error ? error.message : String(error));
          console.error(`[FitWizard] Sync failed for ${collection.table}.`, error);
        }
      }
    } finally {
      syncStateStore.setState({
        running: false,
        lastError: errors.length > 0 ? errors.join('; ') : null,
        lastSyncedAt: errors.length === 0 ? new Date().toISOString() : syncStateStore.getState().lastSyncedAt,
      });
    }

    return result;
  })().finally(() => {
    running = null;
  });

  return running;
}
