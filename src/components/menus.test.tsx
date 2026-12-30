import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { EXERCISE_DATABASE } from '@/test/fixtures/exercises';
import { HistoryEntry } from '@/components/history/HistoryEntry';
import { WorkoutDayCard } from '@/components/plan/WorkoutDayCard';
import { usePlanStore } from '@/stores/planStore';
import type { Plan, WorkoutDay, WorkoutLog } from '@/types/fitness';

const bench = EXERCISE_DATABASE.find((exercise) => exercise.id === 'barbell_bench_press')!;
const day: WorkoutDay = {
    dayIndex: 0,
    name: 'Full Body A',
    focusTags: ['full_body'],
    estimatedDuration: 12,
    exercises: [{ exercise: bench, sets: 4, reps: '6-12', rir: 2, tempo: '2-0-2', restSeconds: 90, rationale: 'Test' }],
};
const log = {
    id: 'log-1',
    planId: 'plan-1',
    dayIndex: 0,
    dayName: 'Full Body A',
    startedAt: new Date('2026-12-29T13:00:00Z'),
    duration: 42,
    totalVolume: 1200,
    exercises: [{}, {}],
} as unknown as WorkoutLog;

const written = vi.fn(async (_text: string) => undefined);

function At() {
    return <p data-testid="at">{useLocation().pathname}</p>;
}

const open = (ui: React.ReactElement) =>
    render(
        <MemoryRouter>
            {ui}
            <At />
        </MemoryRouter>,
    );

const choose = (name: string) => fireEvent.click(screen.getByRole('menuitem', { name }));

describe('right-click menus', () => {
    beforeEach(() => {
        written.mockClear();
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: written } });
        usePlanStore.setState({ currentPlan: null, planHistory: [] });
    });

    it('offers to start or copy a workout day', () => {
        open(<WorkoutDayCard day={day} planId="plan-1" onSwap={vi.fn()} />);
        fireEvent.contextMenu(screen.getByText('Full Body A'));
        choose('Copy workout');
        expect(written.mock.calls[0][0]).toMatch(/^Full Body A\n.*Bench Press.*4 sets.*6-12 reps/);

        fireEvent.contextMenu(screen.getByText('Full Body A'));
        choose('Start Workout');
        expect(screen.getByTestId('at')).toHaveTextContent('/workout/plan-1/0');
    });

    it('offers swap and copy on one exercise', () => {
        const onSwap = vi.fn();
        open(<WorkoutDayCard day={day} planId="plan-1" onSwap={onSwap} />);
        fireEvent.contextMenu(screen.getByText(/Bench Press/));
        expect(screen.queryByRole('menuitem', { name: 'Copy workout' })).toBeNull();
        choose('Swap');
        expect(onSwap).toHaveBeenCalledWith(expect.objectContaining({ dayIndex: 0, exerciseIndex: 0 }));
    });

    it('copies a past workout, and repeats it while its plan is still here', () => {
        usePlanStore.setState({ planHistory: [{ id: 'plan-1', workoutDays: [day] } as unknown as Plan] });
        open(<HistoryEntry log={log} />);
        fireEvent.contextMenu(screen.getByText('Full Body A'));
        choose('Copy summary');
        expect(written.mock.calls[0][0]).toContain('42 min, 1,200 lbs');

        fireEvent.contextMenu(screen.getByText('Full Body A'));
        choose('Do this workout again');
        expect(screen.getByTestId('at')).toHaveTextContent('/workout/plan-1/0');
    });

    it('does not offer to repeat a workout whose plan is gone', () => {
        open(<HistoryEntry log={log} />);
        fireEvent.contextMenu(screen.getByText('Full Body A'));
        expect(screen.getByRole('menuitem', { name: 'Copy summary' })).toBeInTheDocument();
        expect(screen.queryByRole('menuitem', { name: 'Do this workout again' })).toBeNull();
    });
});
