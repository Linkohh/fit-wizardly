import { StrictMode } from 'react';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate, type NavigateFunction } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getNativePlatform } from '@/lib/platform';
import { readLastScreen, saveLastScreen } from '@/lib/resumeRoute';
import { useResumeScreen } from './useResumeScreen';

vi.mock('@/lib/platform', () => ({ getNativePlatform: vi.fn() }));

let go: NavigateFunction;

function Probe() {
    useResumeScreen();
    go = useNavigate();
    const { pathname, search } = useLocation();
    return <p data-testid="at">{pathname + search}</p>;
}

const openAt = (path: string) =>
    render(
        <StrictMode>
            <MemoryRouter initialEntries={[path]}>
                <Probe />
            </MemoryRouter>
        </StrictMode>,
    );

describe('useResumeScreen', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.mocked(getNativePlatform).mockReturnValue('android');
    });

    it('returns to the last screen when the Android app starts again', () => {
        saveLastScreen('/history?week=2');
        openAt('/');
        expect(screen.getByTestId('at')).toHaveTextContent('/history?week=2');
    });

    it('stays where it was opened on any other start', () => {
        saveLastScreen('/history');
        openAt('/profile');
        expect(screen.getByTestId('at')).toHaveTextContent('/profile');
    });

    it.each(['web', 'ios'] as const)('leaves %s as it was', (platform) => {
        vi.mocked(getNativePlatform).mockReturnValue(platform);
        saveLastScreen('/history');
        openAt('/');
        expect(screen.getByTestId('at')).toHaveTextContent(/^\/$/);
    });

    it('remembers each screen visited', () => {
        openAt('/');
        act(() => void go('/nutrition'));
        expect(readLastScreen()).toBe('/nutrition');
        act(() => void go('/'));
        expect(readLastScreen()).toBeNull();
    });
});
