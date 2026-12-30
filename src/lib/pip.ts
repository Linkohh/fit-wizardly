import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export type PipKind = 'none' | 'rest' | 'video';

/** The Android app's picture-in-picture plugin (PipPlugin.java). */
interface PipPlugin {
    /** What the small window would show if the user leaves the app now. */
    setContent(options: { kind: PipKind; skipLabel: string; addLabel: string }): Promise<void>;
    addListener(event: 'modeChanged', listener: (state: { active: boolean }) => void): Promise<PluginListenerHandle>;
    addListener(event: 'action', listener: (action: { id: 'skip' | 'add30' }) => void): Promise<PluginListenerHandle>;
}

export const Pip = registerPlugin<PipPlugin>('Pip');
