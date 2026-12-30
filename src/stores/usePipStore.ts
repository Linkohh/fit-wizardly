import { create } from 'zustand';

/** Whether a demonstration is playing, so it can follow the user into picture-in-picture. Not persisted. */
export const usePipStore = create<{ videoPlaying: boolean }>()(() => ({ videoPlaying: false }));
