import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { getNativePlatform } from '@/lib/platform';

vi.mock('@/lib/platform', async (original) => ({
    ...(await original<typeof import('@/lib/platform')>()),
    getNativePlatform: vi.fn(() => 'android'),
}));

/** The device's saved data, shared by both windows. */
const disk = new Map<string, string>();
const storage: StateStorage = {
    getItem: async (name) => disk.get(name) ?? null,
    setItem: async (name, value) => void disk.set(name, value),
    removeItem: async (name) => void disk.delete(name),
};

/** A window: its own copy of the module, its own memory; localStorage and the disk are shared. */
async function openWindow() {
    vi.resetModules();
    const sync = await import('./windowSync');
    const guarded = sync.guardForWindows(storage);
    let copy: string | null = null;
    // Like zustand's persist: a value that is there at once is applied at once.
    const load = () => {
        const value = guarded.getItem('plans');
        if (typeof value !== 'string' && value !== null) return value.then((read) => void (copy = read));
        copy = value;
        return Promise.resolve();
    };
    const rehydrate = vi.fn(load);
    sync.setStoreLoader(async (name) => (name === 'plans' ? { persist: { rehydrate } } : null));
    await load();
    await sync.preload(['plans']);
    return {
        sync,
        rehydrate,
        copy: () => copy,
        save: async (value: string) => {
            copy = value;
            await guarded.setItem('plans', value);
        },
        erase: async () => void (await guarded.removeItem('plans')),
    };
}

const signal = (key: string, newValue: string | null) => window.dispatchEvent(new StorageEvent('storage', { key, newValue }));

describe('two windows on the same saved data', () => {
    beforeEach(() => {
        disk.clear();
        localStorage.clear();
        vi.mocked(getNativePlatform).mockReturnValue('android');
    });
    afterEach(() => vi.restoreAllMocks());

    it('never lets an out-of-date window overwrite the other', async () => {
        const main = await openWindow();
        const second = await openWindow();

        await main.save('plan with a new exercise');
        await second.save('old plan plus a favorite');

        expect(disk.get('plans')).toBe('plan with a new exercise');
        await vi.waitFor(() => expect(second.copy()).toBe('plan with a new exercise'));
        // Up to date again, it may save.
        await second.save('both changes');
        expect(disk.get('plans')).toBe('both changes');
    });

    // Catching up before a tap relies on zustand applying a value it is handed at once.
    it('catches up on the spot with the real persist middleware', async () => {
        vi.resetModules();
        const sync = await import('./windowSync');
        const { create } = await import('zustand');
        const { createJSONStorage, persist } = await import('zustand/middleware');
        const store = create<{ sets: number }>()(
            persist(() => ({ sets: 0 }), { name: 'plans', storage: createJSONStorage(() => sync.guardForWindows(storage)) }),
        );
        await store.persist.rehydrate();
        sync.setStoreLoader(async () => store);
        await sync.preload(['plans']);
        const stop = sync.watchOtherWindows();

        // The other window saves.
        localStorage.setItem('fitwizard-live:plans', JSON.stringify({ state: { sets: 5 }, version: 0 }));
        localStorage.setItem('fitwizard-rev:plans', 'other:1');
        signal('fitwizard-rev:plans', 'other:1');

        expect(store.getState().sets).toBe(5);
        stop();
    });

    // The shared browser storage holds only about 5 million characters for the whole app.
    it('still saves to the device when browser storage is full', async () => {
        const main = await openWindow();
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('full', 'QuotaExceededError');
        });

        await main.save('a workout logged on a full phone');
        await main.save('and another');

        expect(disk.get('plans')).toBe('and another');
    });

    it('keeps a large history out of browser storage, and still protects it', async () => {
        const main = await openWindow();
        const second = await openWindow();
        const history = 'x'.repeat(300_000);

        await main.save(history);
        await second.save('old plan plus a favorite');

        expect(localStorage.getItem('fitwizard-live:plans')).toBeNull();
        expect(disk.get('plans')).toBe(history);
        await vi.waitFor(() => expect(second.copy()).toBe(history));
    });

    it('loads the other window’s change when told about it', async () => {
        const main = await openWindow();
        const second = await openWindow();
        const stop = second.sync.watchOtherWindows();

        await main.save('logged a set');
        signal('fitwizard-done:plans', localStorage.getItem('fitwizard-done:plans'));

        await vi.waitFor(() => expect(second.copy()).toBe('logged a set'));
        await second.save('logged two sets');
        expect(disk.get('plans')).toBe('logged two sets');
        stop();
    });

    it('catches up before a tap is handled, so neither change is lost', async () => {
        const main = await openWindow();
        const second = await openWindow();
        const stop = second.sync.watchOtherWindows();

        await main.save('a');
        // No signal has arrived yet; the tap itself is enough.
        window.dispatchEvent(new Event('pointerdown'));
        expect(second.copy()).toBe('a');
        await second.save('a, then b');
        expect(disk.get('plans')).toBe('a, then b');
        stop();
    });

    it('catches up at once when the other window changes something', async () => {
        const main = await openWindow();
        const second = await openWindow();
        const stop = second.sync.watchOtherWindows();

        await main.save('a');
        signal('fitwizard-rev:plans', localStorage.getItem('fitwizard-rev:plans'));

        expect(second.copy()).toBe('a');
        stop();
    });

    it('still works when the shared copy does not fit', async () => {
        const main = await openWindow();
        const second = await openWindow();
        const real = Storage.prototype.setItem;
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
            if (key.startsWith('fitwizard-live:')) throw new DOMException('full', 'QuotaExceededError');
            real.call(this, key, value);
        });

        await main.save('too big to share');
        await second.save('out of date');

        expect(disk.get('plans')).toBe('too big to share');
        await vi.waitFor(() => expect(second.copy()).toBe('too big to share'));
    });

    it('lets one window keep saving on its own', async () => {
        const main = await openWindow();
        await main.save('one');
        await main.save('two');
        expect(disk.get('plans')).toBe('two');
        expect(main.rehydrate).not.toHaveBeenCalled();
    });

    it('starts the window again when the other one erases the data', async () => {
        const main = await openWindow();
        const second = await openWindow();
        const restart = vi.fn();
        const stop = second.sync.watchOtherWindows(restart);

        await main.save('something');
        await main.erase();
        signal('fitwizard-done:plans', localStorage.getItem('fitwizard-done:plans'));

        expect(restart).toHaveBeenCalledTimes(1);
        expect(localStorage.getItem('fitwizard-live:plans')).toBeNull();
        stop();
    });

    it('stays out of the way outside the Android app', async () => {
        vi.mocked(getNativePlatform).mockReturnValue('web');
        const first = await openWindow();
        const other = await openWindow();
        await first.save('one');
        await other.save('two');
        expect(disk.get('plans')).toBe('two');
    });
});
