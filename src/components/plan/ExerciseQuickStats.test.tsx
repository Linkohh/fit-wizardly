import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExerciseQuickStats } from './ExerciseQuickStats';

const store = vi.hoisted(() => ({
    weight: 0,
    state() {
        const sets = [{ setNumber: 1, weight: this.weight, reps: 12, completed: true }];
        return {
            preferredWeightUnit: 'lbs',
            workoutLogs: [],
            getLastPerformance: () => ({ exerciseId: 'push_up', sets }),
        };
    },
}));

vi.mock('@/stores/planStore', () => ({
    usePlanStore: (select: (state: unknown) => unknown) => select(store.state()),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const open = () => {
    render(<ExerciseQuickStats exerciseId="push_up" />);
    fireEvent.click(screen.getByRole('button', { name: 'Toggle exercise stats' }));
};

describe('ExerciseQuickStats', () => {
    it('gives no one-rep max for sets done without weight', () => {
        store.weight = 0;
        open();

        expect(screen.getByText(/plan\.quick_stats\.last/)).toBeInTheDocument();
        expect(screen.queryByText(/plan\.quick_stats\.est_1rm/)).not.toBeInTheDocument();
    });

    it('estimates a one-rep max for weighted sets', () => {
        store.weight = 100;
        open();

        expect(screen.getByText(/plan\.quick_stats\.est_1rm/)).toHaveTextContent('140lbs');
    });
});
