import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The nutrition store files meals under a YYYY-MM-DD key. That key has to be the
 * user's calendar day, which is not the UTC day for part of every day.
 */
const cases = [
    { zone: 'America/New_York', instant: '2026-12-15T00:30:00Z', localDay: '2026-12-14' },
    { zone: 'Asia/Tokyo', instant: '2026-12-14T23:30:00Z', localDay: '2026-12-15' },
];

describe.each(cases)('nutrition store "today" in $zone', ({ zone, instant, localDay }) => {
    beforeEach(() => {
        vi.stubEnv('TZ', zone);
        vi.useFakeTimers();
        vi.setSystemTime(new Date(instant));
        window.localStorage.clear();
        vi.resetModules();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllEnvs();
    });

    it('selects the local day by default', async () => {
        const { useNutritionStore } = await import('@/stores/nutritionStore');

        expect(useNutritionStore.getState().selectedDate).toBe(localDay);
    });

    it('falls back to the local day when the saved day is unreadable', async () => {
        const { sanitizeNutritionPersistedState } = await import('@/stores/nutritionStore.persistence');

        expect(sanitizeNutritionPersistedState({ selectedDate: 'garbage' }).selectedDate).toBe(localDay);
    });

    it("applies new targets to the local day's log", async () => {
        const { useNutritionStore } = await import('@/stores/nutritionStore');
        const targets = { calories: 2000, protein: 140, carbs: 220, fats: 60 };
        useNutritionStore.setState({
            history: {
                [localDay]: {
                    id: localDay,
                    date: localDay,
                    meals: [],
                    water: 0,
                    targets: { calories: 2500, protein: 150, carbs: 300, fats: 70 },
                    isWorkoutDay: false,
                },
            },
        });

        useNutritionStore.getState().setProfile(
            {
                weight: 80,
                height: 180,
                age: 30,
                gender: 'male',
                activityLevel: 'moderate',
                goal: 'maintain',
                dailyWaterGoal: 2500,
            },
            targets,
        );

        expect(useNutritionStore.getState().history[localDay].targets).toEqual(targets);
    });
});
