import { beforeEach, describe, expect, it } from 'vitest';
import { WORKOUT_PLACE_KEY, clearWorkoutPlace, readWorkoutPlace, saveWorkoutPlace } from './workoutPlace';

describe('the place in a workout', () => {
    beforeEach(() => localStorage.clear());

    it('is read back for the same workout only', () => {
        saveWorkoutPlace('plan:0:100', { exercise: 2, notes: 'left knee' });
        expect(readWorkoutPlace('plan:0:100')).toEqual({ exercise: 2, notes: 'left knee' });
        expect(readWorkoutPlace('plan:0:200')).toBeNull();
    });

    it('can be cleared', () => {
        saveWorkoutPlace('plan:0:100', { exercise: 1, notes: '' });
        clearWorkoutPlace();
        expect(readWorkoutPlace('plan:0:100')).toBeNull();
    });

    it.each(['nope', '{"id":"plan:0:100","exercise":-1,"notes":""}', '{"id":"plan:0:100","exercise":1}'])(
        'ignores damaged data: %s',
        (saved) => {
            localStorage.setItem(WORKOUT_PLACE_KEY, saved);
            expect(readWorkoutPlace('plan:0:100')).toBeNull();
        },
    );
});
