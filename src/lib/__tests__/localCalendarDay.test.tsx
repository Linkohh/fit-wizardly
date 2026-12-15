import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, Plan, WorkoutLog } from '@/types/fitness';
import type { CircleChallenge } from '@/types/supabase';

/**
 * "A day" means the user's calendar day. Each zone is pinned to a moment when
 * that differs from the UTC day.
 */
const cases = [
    {
        zone: 'America/New_York',
        now: '2026-12-15T00:30:00Z', // Dec 14, 19:30 local
        today: '2026-12-14',
        // 18:00 and 20:00 local on one day, either side of UTC midnight
        sameDay: ['T23:00:00Z', 'T01:00:00Z'],
        sameDayOffsets: [0, 1],
    },
    {
        zone: 'Asia/Tokyo',
        now: '2026-12-14T23:30:00Z', // Dec 15, 08:30 local
        today: '2026-12-15',
        // 08:00 and 10:00 local on one day, either side of UTC midnight
        sameDay: ['T23:00:00Z', 'T01:00:00Z'],
        sameDayOffsets: [-1, 0],
    },
];

/** YYYY-MM-DD `offset` days from `day`. */
function shift(day: string, offset: number): string {
    const [year, month, date] = day.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, date + offset)).toISOString().slice(0, 10);
}

describe.each(cases)('local calendar day in $zone', ({ zone, now, today, sameDay, sameDayOffsets }) => {
    beforeEach(() => {
        vi.stubEnv('TZ', zone);
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(now));
        window.localStorage.clear();
        vi.resetModules();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllEnvs();
    });

    it('files a readiness check-in under today', async () => {
        const { useReadinessStore } = await import('@/stores/readinessStore');
        useReadinessStore.setState({ logs: [] });

        const entry = useReadinessStore
            .getState()
            .logReadiness({ sleepQuality: 4, muscleSoreness: 2, energyLevel: 4, stressLevel: 2 });

        expect(entry.date).toBe(today);
        expect(useReadinessStore.getState().hasLoggedToday()).toBe(true);
        expect(useReadinessStore.getState().getTodayLog()?.date).toBe(today);
    });

    it('counts a recovery streak over local days', async () => {
        const { useReadinessStore } = await import('@/stores/readinessStore');
        const { useAchievementStore } = await import('@/stores/achievementStore');
        const unlockBadge = vi.fn();
        useAchievementStore.setState({ unlockBadge });
        const past = { sleepQuality: 3, muscleSoreness: 3, energyLevel: 3, stressLevel: 3, overallScore: 3 } as const;
        useReadinessStore.setState({
            logs: [
                { date: shift(today, -1), ...past },
                { date: shift(today, -2), ...past },
            ],
        });

        useReadinessStore
            .getState()
            .logReadiness({ sleepQuality: 4, muscleSoreness: 2, energyLevel: 4, stressLevel: 2 });

        expect(unlockBadge).toHaveBeenCalledWith('recovery_streak_3');
    });

    it('dates a new body measurement today and shows that day in history', async () => {
        const { BodyTracker } = await import('@/components/measurements/BodyTracker');
        render(<BodyTracker />);

        const input = screen.getByLabelText<HTMLInputElement>('Date');
        expect(input.value).toBe(today);

        fireEvent.click(screen.getByRole('button', { name: /Save Log/ }));

        const day = Number(today.slice(-2));
        expect(screen.getByText(`December ${day}, 2026`)).toBeInTheDocument();
    });

    it('keeps the exercise of the day for the whole local day', async () => {
        const { getExerciseOfTheDay } = await import('@/lib/smart-recommendations');
        const exercises = Array.from(
            { length: 7 },
            (_, i) => ({ id: `ex-${i}`, primaryMuscles: [], category: 'strength' }) as unknown as Exercise,
        );
        const [year, month, day] = today.split('-').map(Number);

        const picks = [0, 6, 12, 18, 23].map((hour) => {
            vi.setSystemTime(new Date(year, month - 1, day, hour));
            return getExerciseOfTheDay(exercises)?.id;
        });

        expect(new Set(picks).size).toBe(1);
    });

    it('counts two workouts on one local day as one training day', async () => {
        const { suggestSplitAdjustment } = await import('@/lib/progressionEngine');
        // Three Wednesdays, two sessions each.
        const logs = ['2026-11-25', '2026-12-02', '2026-12-09'].flatMap((wednesday) =>
            sameDay.map(
                (time, i) =>
                    ({ completedAt: `${shift(wednesday, sameDayOffsets[i])}${time}` }) as unknown as WorkoutLog,
            ),
        );
        const plan = { selections: { daysPerWeek: 4 } } as unknown as Plan;

        expect(suggestSplitAdjustment(logs, plan)?.actualDaysPerWeek).toBe(1);
    });

    it('saves the challenge dates that were picked', async () => {
        const { createChallengeActions } = await import('@/stores/circles/challenges');
        const insert = vi.fn().mockResolvedValue({ error: null });
        const actions = createChallengeActions({
            set: vi.fn(),
            get: () => ({ fetchChallenges: vi.fn(), postActivity: vi.fn() }),
            supabase: {
                auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
                from: () => ({ insert }),
            },
            isSupabaseConfigured: () => true,
        } as unknown as Parameters<typeof createChallengeActions>[0]);

        // The calendar gives local midnight; the default is "now plus n days".
        await actions.createChallenge('c1', 'Test', 'streak', new Date(2026, 11, 20), new Date(2026, 11, 27, 19, 30));

        expect(insert).toHaveBeenCalledWith(
            expect.objectContaining({ start_date: '2026-12-20', end_date: '2026-12-27' }),
        );
    });

    it('shows challenge dates as stored and stays active through the end date', async () => {
        const { ChallengeCard } = await import('@/components/circles/challenges/ChallengeCard');
        const challenge = {
            id: 'ch1',
            title: 'Week of streaks',
            start_date: shift(today, -6),
            end_date: today,
        } as unknown as CircleChallenge;

        render(<ChallengeCard challenge={challenge} />);

        const day = Number(today.slice(-2));
        expect(screen.getByText(`Dec ${day - 6} - Dec ${day}`)).toBeInTheDocument();
        expect(screen.getByText('Active')).toBeInTheDocument();
    });
});
