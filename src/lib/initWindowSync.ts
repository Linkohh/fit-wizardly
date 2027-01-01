import { loadPersistedStore, USER_DATA_STORE_NAMES } from '@/lib/storage/clearLocalUserData';
import { preload, setStoreLoader, watchOtherWindows } from '@/lib/windowSync';

/** Android only; does nothing elsewhere. */
export function initWindowSync(): void {
    setStoreLoader((name) => loadPersistedStore(name) as ReturnType<Parameters<typeof setStoreLoader>[0]>);
    watchOtherWindows();
    void preload(USER_DATA_STORE_NAMES);
}
