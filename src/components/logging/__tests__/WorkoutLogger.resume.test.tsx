import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkoutLogger } from '../WorkoutLogger';

const mocks = vi.hoisted(() => ({ startedAt: new Date('2026-12-29T13:00:00Z') as Date | string }));

const lift = (name: string) => ({ exercise: { id: name, name }, sets: 1, reps: '8', rir: 2, restSeconds: 90 });
const logged = (name: string) => ({ exerciseId: name, exerciseName: name, sets: [{ setNumber: 1, completed: false }], skipped: false });

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, fallback?: string) => (typeof fallback === 'string' ? fallback : key),
        i18n: { language: 'en', resolvedLanguage: 'en' },
    }),
}));
vi.mock('@/stores/readinessStore', () => ({ useReadinessStore: () => ({ getTodayLog: () => undefined }) }));
vi.mock('@/stores/planStore', () => ({
    usePlanStore: () => ({
        getPlanById: () => ({
            id: 'plan-1',
            workoutDays: [{ dayIndex: 0, name: 'Upper A', exercises: [lift('Bench Press'), lift('Barbell Row')] }],
            rirProgression: [{ week: 1, targetRIR: 2, isDeload: false }],
        }),
        activeWorkout: {
            planId: 'plan-1',
            dayIndex: 0,
            dayName: 'Upper A',
            startedAt: mocks.startedAt,
            exercises: [logged('Bench Press'), logged('Barbell Row')],
        },
        startWorkout: vi.fn(),
        cancelWorkout: vi.fn(),
        logSet: vi.fn(),
        skipExercise: vi.fn(),
        swapExercise: vi.fn(),
        completeWorkout: vi.fn(() => null),
        preferredWeightUnit: 'lbs',
        getLastPerformance: () => null,
        startRestTimer: vi.fn(),
    }),
}));
vi.mock('../SetLogger', () => ({ SetLogger: () => <div /> }));
vi.mock('../RestTimer', () => ({ RestTimer: () => <div /> }));
vi.mock('../WarmUpSets', () => ({ WarmUpSets: () => <div /> }));
vi.mock('@/hooks/useWorkoutTimer', () => ({ useWorkoutTimer: () => ({ formattedTime: '00:00' }) }));
vi.mock('@/hooks/useHaptics', () => ({
    NotificationType: { Success: 'success' },
    useHaptics: () => ({ impact: vi.fn(), notification: vi.fn() }),
}));

const openWorkout = () =>
    render(
        <MemoryRouter initialEntries={['/workout/plan-1/0']}>
            <Routes>
                <Route path="/workout/:planId/:dayIndex" element={<WorkoutLogger />} />
            </Routes>
        </MemoryRouter>,
    );

const notesBox = () => screen.getByRole('textbox');

describe('WorkoutLogger after the app was closed', () => {
    beforeEach(() => {
        localStorage.clear();
        mocks.startedAt = new Date('2026-12-29T13:00:00Z');
    });

    it('opens on the same exercise with the notes typed so far', () => {
        const first = openWorkout();
        fireEvent.click(screen.getByRole('button', { name: /next/i }));
        fireEvent.change(notesBox(), { target: { value: 'left knee sore' } });
        first.unmount();

        openWorkout();

        expect(screen.getAllByText('Barbell Row').length).toBeGreaterThan(0);
        expect(screen.queryByText('Bench Press')).not.toBeInTheDocument();
        expect(notesBox()).toHaveValue('left knee sore');
    });

    it('starts a later workout at the first exercise', () => {
        const first = openWorkout();
        fireEvent.click(screen.getByRole('button', { name: /next/i }));
        first.unmount();

        mocks.startedAt = new Date('2026-12-30T13:00:00Z');
        openWorkout();

        expect(screen.getAllByText('Bench Press').length).toBeGreaterThan(0);
    });
});
