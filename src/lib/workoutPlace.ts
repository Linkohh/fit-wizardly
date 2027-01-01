import { z } from 'zod';

/**
 * Where you are in the workout in progress: the exercise on screen and the
 * notes typed so far. The sets themselves are saved by the plan store.
 */
export const WORKOUT_PLACE_KEY = 'fitwizard-workout-place';

const savedPlace = z.object({
    id: z.string(),
    exercise: z.number().int().min(0),
    notes: z.string(),
});

export type WorkoutPlace = Omit<z.infer<typeof savedPlace>, 'id'>;

export function saveWorkoutPlace(id: string, place: WorkoutPlace): void {
    try {
        localStorage.setItem(WORKOUT_PLACE_KEY, JSON.stringify({ id, ...place }));
    } catch {
        // Storage blocked or full; the workout still starts at its first exercise.
    }
}

export function readWorkoutPlace(id: string): WorkoutPlace | null {
    try {
        const { data } = savedPlace.safeParse(JSON.parse(localStorage.getItem(WORKOUT_PLACE_KEY) ?? 'null'));
        return data?.id === id ? { exercise: data.exercise, notes: data.notes } : null;
    } catch {
        return null;
    }
}

export function clearWorkoutPlace(): void {
    try {
        localStorage.removeItem(WORKOUT_PLACE_KEY);
    } catch {
        // Nothing was saved if storage is blocked.
    }
}
