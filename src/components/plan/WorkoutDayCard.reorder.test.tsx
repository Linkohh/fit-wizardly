import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { EXERCISE_DATABASE } from '@/test/fixtures/exercises';
import { usePlanStore } from '@/stores/planStore';
import type { Plan } from '@/types/fitness';
import { WorkoutDayCard } from './WorkoutDayCard';

const prescription = (id: string) => ({
    exercise: EXERCISE_DATABASE.find((exercise) => exercise.id === id)!,
    sets: 3, reps: '8', rir: 2, tempo: '2-0-2', restSeconds: 90, rationale: '',
});
const plan = {
    id: 'plan-1',
    selections: { equipment: [], constraints: [], experienceLevel: 'beginner' },
    workoutDays: [
        {
            dayIndex: 0,
            name: 'Upper A',
            focusTags: ['chest'],
            estimatedDuration: 30,
            exercises: EXERCISE_DATABASE.slice(0, 3).map((exercise) => prescription(exercise.id)),
        },
    ],
} as unknown as Plan;
const [first, second, third] = plan.workoutDays[0].exercises.map((item) => item.exercise.id);

function Day() {
    const day = usePlanStore((state) => state.currentPlan!.workoutDays[0]);
    return <WorkoutDayCard day={day} planId="plan-1" onSwap={vi.fn()} />;
}

const order = () => usePlanStore.getState().currentPlan!.workoutDays[0].exercises.map((item) => item.exercise.id);
const handles = () => screen.getAllByRole('button', { name: /^Reorder / });

function dataTransfer() {
    const data: Record<string, string> = {};
    return {
        data,
        get types() {
            return Object.keys(data);
        },
        setData: (type: string, value: string) => void (data[type] = value),
        getData: (type: string) => data[type] ?? '',
        setDragImage: vi.fn(),
    };
}

describe('reordering a workout day', () => {
    beforeEach(() => {
        usePlanStore.setState({ currentPlan: plan, planHistory: [plan], activeWorkout: null });
    });

    it('moves an exercise with the arrow keys on its handle', () => {
        render(<Day />, { wrapper: MemoryRouter });
        fireEvent.keyDown(handles()[0], { key: 'ArrowDown' });
        expect(order()).toEqual([second, first, third]);
        expect(usePlanStore.getState().planHistory[0].workoutDays[0].exercises[0].exercise.id).toBe(second);
    });

    it('moves an exercise by dragging it onto another, and offers its text to other apps', () => {
        render(<Day />, { wrapper: MemoryRouter });
        const transfer = dataTransfer();
        fireEvent.dragStart(handles()[2], { dataTransfer: transfer });
        expect(transfer.data['text/plain']).toContain('3 sets');

        const target = handles()[0].closest('[data-exercise-block]')!;
        fireEvent.dragOver(target, { dataTransfer: transfer });
        fireEvent.drop(target, { dataTransfer: transfer });

        expect(order()).toEqual([third, first, second]);
    });

    // Android's WebView hands the drop target plain text only; a private type does not survive.
    it('moves it on Android, where the drop only carries plain text', () => {
        render(<Day />, { wrapper: MemoryRouter });
        const start = dataTransfer();
        fireEvent.dragStart(handles()[2], { dataTransfer: start });
        const arrived = dataTransfer();
        arrived.setData('text/plain', start.data['text/plain']);

        const target = handles()[0].closest('[data-exercise-block]')!;
        fireEvent.dragOver(target, { dataTransfer: arrived });
        fireEvent.drop(target, { dataTransfer: arrived });

        expect(order()).toEqual([third, first, second]);
    });

    it('leaves the order alone for text dragged in from elsewhere', () => {
        render(<Day />, { wrapper: MemoryRouter });
        const start = dataTransfer();
        fireEvent.dragStart(handles()[2], { dataTransfer: start });
        fireEvent.dragEnd(handles()[2], { dataTransfer: start });
        const foreign = dataTransfer();
        foreign.setData('text/plain', 'a note from another app');

        const target = handles()[0].closest('[data-exercise-block]')!;
        expect(fireEvent.dragOver(target, { dataTransfer: foreign })).toBe(true);
        fireEvent.drop(target, { dataTransfer: foreign });

        expect(order()).toEqual([first, second, third]);
    });

    it('does not open the menu when the handle is held with a finger', () => {
        render(<Day />, { wrapper: MemoryRouter });
        const held = createEvent.contextMenu(handles()[1]);
        Object.defineProperty(held, 'pointerType', { value: 'touch' });
        fireEvent(handles()[1], held);
        expect(screen.queryByRole('menuitem')).toBeNull();
    });

    it('offers Move up and Move down in the right-click menu', () => {
        render(<Day />, { wrapper: MemoryRouter });
        fireEvent.contextMenu(handles()[1]);
        fireEvent.click(screen.getByRole('menuitem', { name: 'Move up' }));
        expect(order()).toEqual([second, first, third]);
    });

    it('holds the order while this day is being trained', () => {
        usePlanStore.setState({
            activeWorkout: {
                planId: 'plan-1', dayIndex: 0, dayName: 'Upper A', startedAt: new Date(),
                exercises: [], currentExerciseIndex: 0, currentSetIndex: 0, restTimerEndTime: null,
            },
        });
        render(<Day />, { wrapper: MemoryRouter });
        fireEvent.keyDown(handles()[0], { key: 'ArrowDown' });
        expect(order()).toEqual([first, second, third]);
    });
});
