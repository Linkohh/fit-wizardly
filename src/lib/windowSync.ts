/**
 * Keeps Android's two windows in step. They share the device's saved data but
 * each holds its own copy in memory and saves the whole of it, so an
 * out-of-date window would erase what the other one just did.
 *
 * - Every save also goes to a "live" copy in localStorage, which both windows
 *   see at once (the file on disk takes a moment), with a new revision number.
 * - A window catches up from the live copy when it hears of a new revision, and
 *   again before it handles a tap or a key, so the action builds on the latest.
 * - A window whose copy is older than the revision may never save. That covers
 *   anything that saves without a tap, such as a timer.
 * - When data is erased, the other window starts again.
 *
 * Both windows run on one thread, so checking a revision and taking the next
 * cannot be interrupted by the other window.
 */
import type { StateStorage } from 'zustand/middleware';
import { getNativePlatform } from '@/lib/platform';

const REVISION = 'fitwizard-rev:';
const LIVE = 'fitwizard-live:';
const LANDED = 'fitwizard-done:';
const ERASED = 'erased:';
/**
 * localStorage holds about 5 million characters for the whole app. A bigger
 * store gets no live copy; the other window reads it from disk instead.
 */
const LIVE_LIMIT = 250_000;

/** Stores that save to localStorage themselves; the event carries their own name. */
const LOCAL_STORES = new Set([
    'fitwizard-preferences',
    'fitwizard-wizard',
    'fitwizard-onboarding',
    'fitwizard-theme',
    'fitwizard-trainer',
]);

interface ReloadableStore {
    persist: { rehydrate: () => unknown };
}
type StoreLoader = (name: string) => Promise<ReloadableStore | null>;

const windowId = Math.random().toString(36).slice(2);
let writes = 0;
/** The revision this window's copy of each store is based on. */
const based = new Map<string, string>();
/** The revision at the latest read from disk, adopted once it has been applied. */
const readAt = new Map<string, string>();
const fromDisk = new Map<string, Promise<void>>();
const stores = new Map<string, ReloadableStore>();
/** The store being caught up from the live copy, if any. */
let fromLive: string | null = null;
let loadStore: StoreLoader = async () => null;

export function setStoreLoader(loader: StoreLoader): void {
    loadStore = loader;
}

const active = () => getNativePlatform() === 'android';
const revision = (name: string) => localStorage.getItem(REVISION + name) ?? '';
const report = (name: string) => (error: unknown) => console.error(`[FitWizard] Could not reload "${name}".`, error);

async function storeFor(name: string): Promise<ReloadableStore | null> {
    const known = stores.get(name) ?? (await loadStore(name));
    if (known) stores.set(name, known);
    return known;
}

/** Has the stores ready, so that catching up can happen on the spot. */
export async function preload(names: readonly string[]): Promise<void> {
    if (!active()) return;
    await Promise.all(names.map((name) => storeFor(name).catch(report(name))));
}

function shareLive(name: string, value: string): void {
    try {
        if (value.length <= LIVE_LIMIT) return localStorage.setItem(LIVE + name, value);
    } catch {
        // Full; the other window reads it from disk instead.
    }
    localStorage.removeItem(LIVE + name);
}

/**
 * Leaves a note for the other window, making room if need be. It must never
 * stop the save to the device, so it reports failure instead of throwing.
 */
function note(key: string, value: string): boolean {
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            localStorage.setItem(key, value);
            return true;
        } catch {
            Object.keys(localStorage)
                .filter((other) => other.startsWith(LIVE))
                .forEach((other) => localStorage.removeItem(other));
        }
    }
    return false;
}

/** Takes the next revision. */
function take(name: string): string {
    const mine = `${windowId}:${++writes}`;
    // Recorded only if it was noted; otherwise this window would seem out of date to itself.
    if (note(REVISION + name, mine)) based.set(name, mine);
    return mine;
}

/** Loads what the other window saved: on the spot from the live copy, else from disk. */
function catchUp(name: string): void {
    const store = stores.get(name);
    if (store && localStorage.getItem(LIVE + name) !== null) {
        const rev = revision(name);
        fromLive = name;
        try {
            // Synchronous here: getItem below hands the value straight over.
            store.persist.rehydrate();
            based.set(name, rev);
        } finally {
            fromLive = null;
        }
        return;
    }
    const next = (fromDisk.get(name) ?? Promise.resolve()).then(async () => {
        const loaded = await storeFor(name);
        if (!loaded) return;
        readAt.delete(name);
        await loaded.persist.rehydrate();
        const read = readAt.get(name);
        if (read !== undefined) based.set(name, read);
    });
    const settled = next.catch(report(name)).finally(() => {
        if (fromDisk.get(name) === settled) fromDisk.delete(name);
    });
    fromDisk.set(name, settled);
}

const behind = (name: string) => based.has(name) && based.get(name) !== revision(name);

/** Wraps the storage the user-data stores save through. */
export function guardForWindows(storage: StateStorage): StateStorage {
    const read = async (name: string) => {
        const rev = revision(name);
        // While reloading, the copy in memory is still the old one until the read is applied.
        if (fromDisk.has(name)) readAt.set(name, rev);
        const value = await storage.getItem(name);
        if (!fromDisk.has(name)) based.set(name, rev);
        return value;
    };

    return {
        getItem(name) {
            if (!active()) return storage.getItem(name);
            return fromLive === name ? localStorage.getItem(LIVE + name) : read(name);
        },
        setItem(name, value) {
            if (!active()) return storage.setItem(name, value);
            // Out of date: saving would undo the other window's work.
            if (behind(name)) return void catchUp(name);
            shareLive(name, value);
            const mine = take(name);
            return Promise.resolve(storage.setItem(name, value)).then(() => void note(LANDED + name, mine));
        },
        removeItem(name) {
            if (!active()) return storage.removeItem(name);
            localStorage.removeItem(LIVE + name);
            const mine = take(name);
            return Promise.resolve(storage.removeItem(name)).then(() => void note(LANDED + name, ERASED + mine));
        },
    };
}

/** Listens for the other window. Returns a function that stops listening. */
export function watchOtherWindows(restart: () => void = () => window.location.reload()): () => void {
    if (!active()) return () => undefined;
    const onStorage = ({ key, newValue }: StorageEvent) => {
        if (!key) return;
        if (key.startsWith(REVISION)) {
            const name = key.slice(REVISION.length);
            if (behind(name) && localStorage.getItem(LIVE + name) !== null) catchUp(name);
        } else if (key.startsWith(LANDED)) {
            const name = key.slice(LANDED.length);
            if (newValue?.startsWith(ERASED)) restart();
            else if (behind(name)) catchUp(name);
        } else if (LOCAL_STORES.has(key)) {
            if (newValue === null) restart();
            else void storeFor(key).then((store) => store?.persist.rehydrate()).catch(report(key));
        }
    };
    // Before the app handles an action, so that it acts on the latest data.
    const beforeAction = () => {
        for (const name of stores.keys()) {
            if (behind(name) && localStorage.getItem(LIVE + name) !== null) catchUp(name);
        }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pointerdown', beforeAction, true);
    window.addEventListener('keydown', beforeAction, true);
    return () => {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener('pointerdown', beforeAction, true);
        window.removeEventListener('keydown', beforeAction, true);
    };
}
