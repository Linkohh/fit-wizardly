import { describe, expect, it } from 'vitest';
import type { ExercisePrescription } from '@/types/fitness';
import { exerciseBlocks, moveBlock } from './workoutOrder';

const ex = (id: string, supersetGroup?: string) => ({ exercise: { id }, supersetGroup }) as unknown as ExercisePrescription;
const ids = (list: ExercisePrescription[]) => list.map((item) => item.exercise.id).join(' ');

const day = [ex('squat'), ex('curl', 'A'), ex('dip', 'A'), ex('row')];

describe('exercise order', () => {
    it('treats a superset as one block', () => {
        expect(exerciseBlocks(day).map(ids)).toEqual(['squat', 'curl dip', 'row']);
    });

    it('moves a block without splitting a superset', () => {
        expect(ids(moveBlock(day, 1, 0))).toBe('curl dip squat row');
        expect(ids(moveBlock(day, 0, 2))).toBe('curl dip row squat');
    });

    it.each([[0, 0], [-1, 1], [0, 3], [5, 0]])('leaves the day alone for a move from %i to %i', (from, to) => {
        expect(moveBlock(day, from, to)).toBe(day);
    });
});
