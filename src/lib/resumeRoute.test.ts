import { beforeEach, describe, expect, it } from 'vitest';
import { RESUME_KEY, RESUME_WINDOW_MS, readLastScreen, saveLastScreen } from './resumeRoute';

describe('the last screen', () => {
    beforeEach(() => localStorage.clear());

    it('is read back within half an hour of leaving', () => {
        saveLastScreen('/history?week=2', 1_000);
        expect(readLastScreen(1_000 + RESUME_WINDOW_MS)).toBe('/history?week=2');
    });

    it('is forgotten after that', () => {
        saveLastScreen('/history', 1_000);
        expect(readLastScreen(1_001 + RESUME_WINDOW_MS)).toBeNull();
    });

    it.each(['/', '/?ref=a', '/onboarding', '/circles/join/abc123'])('does not return to %s', (path) => {
        saveLastScreen(path, 1_000);
        expect(readLastScreen(1_000)).toBeNull();
    });

    it.each(['not json', '{"path":"//other.example","at":1000}', '{"path":"history","at":1000}', '{"at":1000}'])(
        'ignores damaged data: %s',
        (saved) => {
            localStorage.setItem(RESUME_KEY, saved);
            expect(readLastScreen(1_000)).toBeNull();
        },
    );
});
