import { describe, expect, it } from 'vitest';
import type { ExercisePrescription } from '@/types/fitness';
import { usedMovements } from './workoutSwap';

const item = (id: string) => ({ exercise: { id } }) as ExercisePrescription;

describe('usedMovements', () => {
  it('counts a session replacement under its movement, not its provider ID', () => {
    const used = usedMovements([item('bench_press'), item('barbell_row')], { 0: item('wger:1551') });
    expect(used).toContain('push_up');
    expect(used).not.toContain('wger:1551');
  });

  it('still counts the lift that was swapped out', () => {
    expect(usedMovements([item('bench_press')], { 0: item('wger:1551') })).toContain('bench_press');
  });
});
