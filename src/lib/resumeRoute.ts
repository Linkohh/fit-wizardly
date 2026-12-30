import { z } from 'zod';

/**
 * The screen the user was last on. Android may close the app while it is in
 * the background; its quality guidelines ask it to come back where it was.
 */
export const RESUME_KEY = 'fitwizard-last-screen';
export const RESUME_WINDOW_MS = 30 * 60 * 1000;

const savedScreen = z.object({
    // One leading slash: an address inside this app.
    path: z.string().regex(/^\/(?!\/)/),
    at: z.number(),
});

// Home is where the app opens anyway; setup and invite links have their own flows.
const NOT_RESUMED = /^\/(?:$|\?|onboarding\b|circles\/join\/)/;

export function saveLastScreen(path: string, now = Date.now()): void {
    try {
        localStorage.setItem(RESUME_KEY, JSON.stringify({ path, at: now }));
    } catch {
        // Storage blocked or full; the app just opens at Home next time.
    }
}

export function readLastScreen(now = Date.now()): string | null {
    try {
        const { data } = savedScreen.safeParse(JSON.parse(localStorage.getItem(RESUME_KEY) ?? 'null'));
        if (!data || now - data.at > RESUME_WINDOW_MS || NOT_RESUMED.test(data.path)) return null;
        return data.path;
    } catch {
        return null;
    }
}
