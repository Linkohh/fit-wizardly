import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const shared = vi.hoisted(() => ({ platform: 'android', saved: new Map<string, string>() }));

vi.mock('@/lib/platform', () => ({ getNativePlatform: () => shared.platform, isNativeApp: () => true }));
// Both windows read and write the same files.
vi.mock('@/lib/storage/appStorage', () => ({
  appStorage: {
    getItem: async (name: string) => shared.saved.get(name) ?? null,
    setItem: async (name: string, value: string) => void shared.saved.set(name, value),
    removeItem: async (name: string) => void shared.saved.delete(name),
  },
}));

/** One lock, handed on when the window holding it closes. */
function fakeLocks() {
  const waiting: Array<() => void> = [];
  let held = false;
  const grant = () => {
    const next = held ? undefined : waiting.shift();
    if (next) {
      held = true;
      next();
    }
  };
  return {
    request: vi.fn((_name: string, work: () => Promise<unknown>) => {
      waiting.push(() => void work());
      queueMicrotask(grant);
      return new Promise(() => {});
    }),
    closeHolder: () => {
      held = false;
      grant();
    },
  };
}

/** A window has its own copy of every module. */
async function openWindow() {
  vi.resetModules();
  const owner = await import('./owner');
  const outbox = await import('./outbox');
  const state = { hasTurn: false };
  const take = () => void owner.syncTurn().then(() => (state.hasTurn = true));
  return { outbox, state, take };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('syncTurn', () => {
  let locks: ReturnType<typeof fakeLocks>;

  beforeEach(() => {
    shared.platform = 'android';
    shared.saved.clear();
    locks = fakeLocks();
    Object.defineProperty(navigator, 'locks', { configurable: true, value: locks });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'locks');
  });

  it('gives the second window its turn only once the first is closed', async () => {
    const first = await openWindow();
    const second = await openWindow();

    first.take();
    second.take();
    await settle();
    expect([first.state.hasTurn, second.state.hasTurn]).toEqual([true, false]);

    locks.closeHolder();
    await settle();
    expect(second.state.hasTurn).toBe(true);
  });

  it('asks once, however often a window wants to know', async () => {
    const only = await openWindow();

    only.take();
    only.take();
    await settle();

    expect(locks.request).toHaveBeenCalledTimes(1);
    expect(only.state.hasTurn).toBe(true);
  });

  it('reads the upload list again when it takes over', async () => {
    const first = await openWindow();
    const second = await openWindow();
    first.take();
    second.take();
    // The second window had looked at the list while it was still empty.
    await second.outbox.loadOutbox();
    first.outbox.markDirty('plans', 'from-first-window');
    await first.outbox.flushOutboxWrites();

    locks.closeHolder();
    await settle();

    expect(Object.keys(second.outbox.getOutboxEntries('plans'))).toEqual(['from-first-window']);
  });

  it('does not make other platforms wait', async () => {
    shared.platform = 'ios';
    const only = await openWindow();

    only.take();
    await settle();

    expect(only.state.hasTurn).toBe(true);
    expect(locks.request).not.toHaveBeenCalled();
  });
});
