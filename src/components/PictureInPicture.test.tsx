import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { Pip } from '@/lib/pip';
import { getNativePlatform } from '@/lib/platform';
import { usePipStore } from '@/stores/usePipStore';
import { usePlanStore } from '@/stores/planStore';
import { PictureInPicture } from './PictureInPicture';

const listeners = vi.hoisted(() => ({}) as Record<string, (event: never) => void>);

vi.mock('@/lib/pip', () => ({
    Pip: {
        setContent: vi.fn(async () => undefined),
        addListener: vi.fn(async (name: string, listener: (event: never) => void) => {
            listeners[name] = listener;
            return { remove: async () => undefined };
        }),
    },
}));
vi.mock('@/lib/platform', async (original) => ({
    ...(await original<typeof import('@/lib/platform')>()),
    getNativePlatform: vi.fn(() => 'android'),
}));

const rest = (seconds: number | null) =>
    act(() => {
        usePlanStore.setState({
            activeWorkout: {
                planId: 'plan-1',
                dayIndex: 0,
                dayName: 'Upper A',
                startedAt: new Date(),
                exercises: [],
                currentExerciseIndex: 0,
                currentSetIndex: 0,
                restTimerEndTime: seconds === null ? null : Date.now() + seconds * 1000,
            },
        });
    });
const lastContent = () => vi.mocked(Pip.setContent).mock.calls.at(-1)?.[0];
const emit = async (name: string, event: object) => {
    await vi.waitFor(() => expect(listeners[name]).toBeDefined());
    act(() => listeners[name](event as never));
};

describe('picture-in-picture', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.keys(listeners).forEach((name) => delete listeners[name]);
        vi.mocked(getNativePlatform).mockReturnValue('android');
        usePlanStore.setState({ activeWorkout: null });
        usePipStore.setState({ videoPlaying: false });
    });
    afterEach(() => vi.useRealTimers());

    it('is offered while resting, and withdrawn when the rest is over', () => {
        vi.useFakeTimers();
        render(<PictureInPicture />);
        expect(lastContent()).toMatchObject({ kind: 'none' });

        rest(60);
        expect(lastContent()).toMatchObject({ kind: 'rest', skipLabel: 'Skip rest', addLabel: 'Add 30 seconds' });

        act(() => void vi.advanceTimersByTime(61_000));
        expect(lastContent()).toMatchObject({ kind: 'none' });
    });

    it('shows the countdown in the small window and obeys its buttons', async () => {
        render(<PictureInPicture />);
        rest(60);
        expect(screen.queryByTestId('pip-rest')).toBeNull();

        await emit('modeChanged', { active: true });
        expect(screen.getByTestId('pip-rest')).toHaveTextContent(/0:59|1:00/);

        await emit('action', { id: 'add30' });
        expect(screen.getByTestId('pip-rest')).toHaveTextContent(/1:29|1:30/);

        await emit('action', { id: 'skip' });
        expect(usePlanStore.getState().activeWorkout?.restTimerEndTime).toBeNull();
        expect(screen.getByTestId('pip-rest')).toHaveTextContent('Rest over');

        await emit('modeChanged', { active: false });
        expect(screen.queryByTestId('pip-rest')).toBeNull();
    });

    it('fills the small window with a playing demonstration', async () => {
        render(<PictureInPicture />);
        act(() => usePipStore.setState({ videoPlaying: true }));
        expect(lastContent()).toMatchObject({ kind: 'video' });

        await emit('modeChanged', { active: true });
        expect(document.documentElement).toHaveClass('pip-video');
        await emit('modeChanged', { active: false });
        expect(document.documentElement).not.toHaveClass('pip-video');
    });

    it('does nothing outside the Android app', () => {
        vi.mocked(getNativePlatform).mockReturnValue('web');
        render(<PictureInPicture />);
        rest(60);
        expect(Pip.setContent).not.toHaveBeenCalled();
    });
});
