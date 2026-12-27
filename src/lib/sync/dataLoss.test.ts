import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SyncClient, SyncCollection, SyncRow } from '@/lib/sync/types';
import { FAKE_USER as USER, FakeServer } from '@/test/sync/fakeServer';

/**
 * Ways sync used to lose data (review of #125): edits made around an upload
 * were replaced by this device's own earlier version coming back from the
 * cloud, and records saved before sync existed were never queued if the first
 * upload couldn't run straight away. Real engine, triggers and outbox.
 */

interface Note {
  id: string;
  text: string;
}

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  consented: vi.fn(async () => true),
}));

vi.mock('@/lib/healthConsent', () => ({ confirmHealthSyncConsent: mocks.consented }));
vi.mock('@/lib/sync/collections', () => ({ startSyncCollections: mocks.register }));
vi.mock('@/lib/platform', () => ({ isNativeApp: () => false }));
vi.mock('sonner', () => ({ toast: { success: () => undefined, error: () => undefined } }));
vi.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: () => true }));
vi.mock('@/lib/storage/clearLocalUserData', () => ({ clearLocalUserData: async () => undefined }));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: Object.assign(() => null, { getState: () => ({ user: null }) }),
}));
vi.mock('@/stores/preferencesStore', () => ({
  usePreferencesStore: { getState: () => ({ syncToCloud: async () => undefined, offlineQueue: [] }) },
}));

function noteCollection(table: string, local: { items: Note[] }): SyncCollection<Note> {
  return {
    table,
    keyColumn: 'id',
    onConflict: 'user_id,id',
    key: (note) => note.id,
    toRow: (note, userId) => ({ user_id: userId, id: note.id, data: { text: note.text }, deleted_at: null }),
    fromRow: (row) => ({ id: String(row.id), text: (row.data as { text: string }).text }),
    readLocal: () => local.items,
    writeLocal: (items) => {
      local.items = items;
    },
    // Like the real collections: local edit times live only in the outbox.
    getUpdatedAt: () => '',
  };
}

async function loadSync() {
  vi.resetModules();
  const outbox = await import('./outbox');
  const registry = await import('./registry');
  const engine = await import('./engine');
  const triggers = await import('./triggers');
  const signOut = await import('./signOut');
  return { ...outbox, ...registry, ...engine, ...triggers, ...signOut };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The fake client, with a hook that runs before (and one after) the server saves an upload. */
function slowClient(server: FakeServer, hooks: { before?: () => Promise<void>; loseResponse?: () => boolean }): SyncClient {
  const inner = server.client();
  return {
    from: (table) => {
      const query = inner.from(table);
      return {
        ...query,
        upsert: (rows, options) =>
          (async () => {
            await hooks.before?.();
            const result = await query.upsert(rows, options);
            return hooks.loseResponse?.() ? { data: null, error: { message: 'connection reset' } } : result;
          })(),
      };
    },
  };
}

function setOnline(value: boolean) {
  Object.defineProperty(navigator, 'onLine', { value, configurable: true });
}

function textOf(row: SyncRow | undefined): string | undefined {
  return (row?.data as { text: string } | undefined)?.text;
}

describe('sync never drops local data', () => {
  let server: FakeServer;
  /** How far the server's clock is ahead of this device's. */
  let serverAheadMs: number;
  let stop: (() => void) | null = null;

  beforeEach(async () => {
    server = new FakeServer();
    serverAheadMs = 0;
    let last = 0;
    server.now = () => {
      last = Math.max(last + 1, Date.now() + serverAheadMs);
      return new Date(last).toISOString();
    };
    mocks.register.mockReset().mockResolvedValue(() => undefined);
    mocks.consented.mockReset().mockResolvedValue(true);
    setOnline(true);
    const { appStorage } = await import('@/lib/storage/appStorage');
    for (const key of ['outbox', 'cursor', 'first-upload']) await appStorage.removeItem(`fitwizard-sync-${key}`);
  });

  afterEach(() => {
    stop?.();
    stop = null;
    setOnline(true);
  });

  /** Uploads "breakfast" and, while that upload is on its way, makes a second change. */
  async function changeDuringUpload(change: (sync: Awaited<ReturnType<typeof loadSync>>, local: { items: Note[] }) => void) {
    const sync = await loadSync();
    const local = { items: [{ id: 'day', text: 'breakfast' }] };
    sync.registerCollection(noteCollection('notes', local));
    sync.markDirty('notes', 'day');
    let changed = false;
    const client = slowClient(server, {
      before: async () => {
        if (changed) return;
        changed = true;
        await wait(5);
        change(sync, local);
        await wait(5);
      },
    });
    await sync.syncAll(USER, { client });
    expect(sync.countPendingChanges()).toBe(1);
    await sync.syncAll(USER, { client });
    return { sync, local };
  }

  it('keeps an edit made while the previous version was uploading', async () => {
    const { sync, local } = await changeDuringUpload((s, l) => {
      l.items = [{ id: 'day', text: 'breakfast, lunch' }];
      s.markDirty('notes', 'day');
    });
    expect(local.items[0]?.text).toBe('breakfast, lunch');
    expect(textOf(server.rows('notes')[0])).toBe('breakfast, lunch');
    expect(sync.countPendingChanges()).toBe(0);
  });

  it('keeps a delete made while the record was uploading', async () => {
    const { local } = await changeDuringUpload((s, l) => {
      l.items = [];
      s.markDirty('notes', 'day', { deleted: true });
    });
    expect(local.items).toEqual([]);
    expect(server.rows('notes')[0].deleted_at).not.toBeNull();
  });

  it("keeps edits made after an upload when this device's clock is slow", async () => {
    serverAheadMs = 60_000;
    const sync = await loadSync();
    const local = { items: [{ id: 'day', text: 'v1' }] };
    sync.registerCollection(noteCollection('notes', local));
    for (const text of ['v1', 'v2', 'v3']) {
      local.items = [{ id: 'day', text }];
      sync.markDirty('notes', 'day');
      await sync.syncAll(USER, { client: server.client() });
      expect(local.items[0].text).toBe(text);
    }
    expect(textOf(server.rows('notes')[0])).toBe('v3');
  });

  it('keeps an edit when the earlier upload was saved but its reply was lost, even across a restart', async () => {
    let sync = await loadSync();
    const local = { items: [{ id: 'day', text: 'v1' }] };
    sync.registerCollection(noteCollection('notes', local));
    sync.markDirty('notes', 'day');
    serverAheadMs = 60_000;
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const lost = await sync.syncAll(USER, { client: slowClient(server, { loseResponse: () => true }) });
    expect(lost.failed).toBe(1);
    await sync.flushOutboxWrites();

    sync = await loadSync();
    sync.registerCollection(noteCollection('notes', local));
    local.items = [{ id: 'day', text: 'v2' }];
    sync.markDirty('notes', 'day');
    // v1 comes back, v2 fails to upload, and v1 comes back again on the next try.
    server.failNextUpsert = true;
    await sync.syncAll(USER, { client: server.client() });
    expect(local.items[0].text).toBe('v2');
    await sync.syncAll(USER, { client: server.client() });
    expect(local.items[0].text).toBe('v2');
    expect(textOf(server.rows('notes')[0])).toBe('v2');
    consoleError.mockRestore();
  });

  it("keeps a record added again after its delete was sent, when this device's clock is slow", async () => {
    const sync = await loadSync();
    const local = { items: [{ id: 'day', text: 'v1' }] };
    sync.registerCollection(noteCollection('notes', local));
    sync.markDirty('notes', 'day');
    // The delete is made on top of v1 coming back, so it is stamped with the server's (later) time.
    serverAheadMs = 60_000;
    await sync.syncAll(USER, { client: server.client() });
    local.items = [];
    sync.markDirty('notes', 'day', { deleted: true });
    await sync.syncAll(USER, { client: server.client() });
    expect(server.rows('notes')[0].deleted_at).not.toBeNull();

    local.items = [{ id: 'day', text: 'logged again' }];
    sync.markDirty('notes', 'day');
    await sync.syncAll(USER, { client: server.client() });
    expect(local.items[0]?.text).toBe('logged again');
    expect(textOf(server.rows('notes')[0])).toBe('logged again');
    expect(server.rows('notes')[0].deleted_at).toBeNull();
  });

  it('keeps edits made after a failed upload and a restart, on top of a delete that was already sent', async () => {
    let sync = await loadSync();
    const local = { items: [] as Note[] };
    serverAheadMs = 60_000;
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const save = (text: string) => {
      local.items = [{ id: 'day', text }];
      sync.markDirty('notes', 'day');
    };
    sync.registerCollection(noteCollection('notes', local));
    save('v1');
    await sync.syncAll(USER, { client: server.client() });
    local.items = [];
    sync.markDirty('notes', 'day', { deleted: true });
    await sync.syncAll(USER, { client: server.client() });
    await sync.syncAll(USER, { client: server.client() });

    // The server still holds the delete, and every pull returns it again.
    save('added again');
    server.failNextUpsert = true;
    await sync.syncAll(USER, { client: server.client() });
    await sync.flushOutboxWrites();

    sync = await loadSync();
    sync.registerCollection(noteCollection('notes', local));
    save('and changed'); // Before the saved outbox has loaded.
    server.failNextUpsert = true;
    await sync.syncAll(USER, { client: server.client() });
    expect(local.items[0]?.text).toBe('and changed');
    await sync.syncAll(USER, { client: server.client() });
    expect(local.items[0]?.text).toBe('and changed');
    expect(textOf(server.rows('notes')[0])).toBe('and changed');
    consoleError.mockRestore();
  });

  it('still lets a newer edit from another device win', async () => {
    const sync = await loadSync();
    const local = { items: [{ id: 'day', text: 'v1' }] };
    sync.registerCollection(noteCollection('notes', local));
    sync.markDirty('notes', 'day');
    await sync.syncAll(USER, { client: server.client() });
    local.items = [{ id: 'day', text: 'edited here first' }];
    sync.markDirty('notes', 'day');
    await wait(5);
    server.writeFromOtherDevice('notes', { id: 'day', data: { text: 'edited on the phone later' } });

    await sync.syncAll(USER, { client: server.client() });
    expect(local.items[0].text).toBe('edited on the phone later');
    expect(sync.countPendingChanges()).toBe(0);
  });

  it.each([
    ['the device comes back online', false, true],
    ['the consent check works again', true, false],
  ])('backs up existing records when %s, without a restart', async (_name, startOnline, startConsented) => {
    const sync = await loadSync();
    // Saved before sync existed, so nothing was ever queued for it.
    const local = { items: [{ id: 'old', text: 'last month' }] };
    mocks.register.mockImplementation(async () => {
      sync.registerCollection(noteCollection('notes', local));
    });
    setOnline(startOnline);
    mocks.consented.mockResolvedValue(startConsented);
    stop = sync.startSync(USER, { client: server.client(), debounceMs: 0 });
    await wait(40);
    expect(server.rows('notes')).toHaveLength(0);

    setOnline(true);
    mocks.consented.mockResolvedValue(true);
    window.dispatchEvent(new Event('online'));
    await wait(80);
    expect(server.rows('notes').map((row) => row.id)).toEqual(['old']);
  });

  it('retries only the collections that failed, keeping edits to the ones already backed up', async () => {
    const sync = await loadSync();
    const good = { items: [{ id: 'g', text: 'v1' }] };
    const broken = { items: [{ id: 'b', text: 'old' }] };
    mocks.register.mockImplementation(async () => {
      sync.registerCollection(noteCollection('good', good));
      sync.registerCollection(noteCollection('broken', broken));
    });
    server.failingTables.add('broken');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    stop = sync.startSync(USER, { client: server.client(), debounceMs: 0 });
    await wait(80);
    expect(server.rows('good')).toHaveLength(1);

    server.failingTables.delete('broken');
    good.items = [{ id: 'g', text: 'v2' }];
    sync.markDirty('good', 'g');
    await wait(80);
    expect(good.items[0].text).toBe('v2');
    expect(textOf(server.rows('good')[0])).toBe('v2');
    expect(server.rows('broken').map((row) => row.id)).toEqual(['b']);
    consoleError.mockRestore();
  });

  it("warns at sign-out about records that were never backed up, because signing out erases them", async () => {
    const sync = await loadSync();
    const local = { items: [{ id: 'old-1', text: 'a' }, { id: 'old-2', text: 'b' }] };
    sync.registerCollection(noteCollection('notes', local));
    setOnline(false);
    await expect(sync.prepareSignOut(USER)).resolves.toEqual({ pending: 2 });
  });
});
