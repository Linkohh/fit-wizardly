import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { getNativePlatform } from '@/lib/platform';
import { useFoldableStore } from '@/stores/useFoldableStore';

/** The Android app's own file plugin (DesktopPlugin.java). */
interface DesktopPlugin {
    saveFile(options: { name: string; source: string; mimeType: string }): Promise<{ saved: boolean }>;
    readText(options: { uri: string }): Promise<{ text: string }>;
    openWindow(): Promise<void>;
    windowInfo(): Promise<{ secondary: boolean }>;
    addListener(
        event: 'filesDropped',
        listener: (drop: { files: { text: string }[] }) => void,
    ): Promise<PluginListenerHandle>;
}

const Desktop = registerPlugin<DesktopPlugin>('Desktop');

/** Saves where the user chooses. `false` when they back out of the picker. */
export async function saveToFolder(name: string, text: string): Promise<boolean> {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const file = { path: `share/${name}`, directory: Directory.Cache };
    const { uri } = await Filesystem.writeFile({ ...file, data: text, encoding: Encoding.UTF8, recursive: true });
    try {
        return (await Desktop.saveFile({ name, source: uri, mimeType: 'application/json' })).saved;
    } finally {
        void Filesystem.deleteFile(file).catch(() => undefined);
    }
}

export async function readOpenedFile(uri: string): Promise<string> {
    return (await Desktop.readText({ uri })).text;
}

/** Files dragged in from another app: their text, "" for one that could not be read. */
export function onFilesDropped(listener: (texts: string[]) => void): Promise<PluginListenerHandle> {
    return Desktop.addListener('filesDropped', ({ files }) => listener(files.map((file) => file.text)));
}

/** A second window: Android's large screens (600dp and up), and foldables folded or not. */
export function canOpenWindows(): boolean {
    if (getNativePlatform() !== 'android') return false;
    return useFoldableStore.getState().isFoldableDevice || Math.min(window.screen.width, window.screen.height) >= 600;
}

export function openNewWindow(): void {
    void Desktop.openWindow().catch((error: unknown) => console.error('[Desktop] Could not open a window:', error));
}

/** Whether this is the extra window. It leaves cloud sync to the first one. */
export async function isSecondWindow(): Promise<boolean> {
    if (getNativePlatform() !== 'android') return false;
    try {
        return (await Desktop.windowInfo()).secondary;
    } catch {
        return false;
    }
}
