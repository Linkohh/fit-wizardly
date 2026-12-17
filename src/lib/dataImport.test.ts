import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BackupError, parseBackup, restoreFromBackup } from './dataImport';
import { buildUserDataExport, collectUserDataExportSources } from './dataExport';
import { usePlanStore } from '@/stores/planStore';
import { useNutritionStore } from '@/stores/nutritionStore';
import { useMeasurementsStore } from '@/stores/measurementsStore';
import { useReadinessStore } from '@/stores/readinessStore';
import { useCustomExerciseStore } from '@/stores/customExerciseStore';
import { useAchievementStore } from '@/stores/achievementStore';
import { usePreferencesStore } from '@/stores/preferencesStore';

function resetStores() {
    usePlanStore.setState(usePlanStore.getInitialState(), true);
    useNutritionStore.setState(useNutritionStore.getInitialState(), true);
    useMeasurementsStore.setState(useMeasurementsStore.getInitialState(), true);
    useReadinessStore.setState(useReadinessStore.getInitialState(), true);
    useCustomExerciseStore.setState(useCustomExerciseStore.getInitialState(), true);
    useAchievementStore.setState(useAchievementStore.getInitialState(), true);
    usePreferencesStore.setState(usePreferencesStore.getInitialState(), true);
}

const log = (id: string, completedAt: string) => ({
    id, planId: 'plan-1', dayIndex: 0, dayName: 'Push', exercises: [],
    startedAt: completedAt, completedAt, duration: 30, totalVolume: 100,
});

const backup = () => ({
    exportVersion: 3,
    exportedAt: '2026-12-01T00:00:00.000Z',
    currentPlan: { id: 'plan-1', createdAt: '2026-11-01T00:00:00.000Z', workoutDays: [] },
    planHistory: [{ id: 'plan-0', createdAt: '2026-10-01T00:00:00.000Z', workoutDays: [] }],
    workoutLogs: [log('log-1', '2026-11-02T10:00:00.000Z'), log('log-2', '2026-11-05T10:00:00.000Z'), { id: 'bad' }],
    personalRecords: [],
    readinessLogs: [{ date: '2026-11-02', sleepQuality: 4, muscleSoreness: 2, energyLevel: 4, stressLevel: 2, overallScore: 80 }],
    nutrition: {
        profile: null, targets: { calories: 2500, protein: 180, carbs: 250, fats: 70 },
        history: {
            '2026-11-02': {
                id: '2026-11-02', date: '2026-11-02', water: 500, isWorkoutDay: false,
                targets: { calories: 2500, protein: 180, carbs: 250, fats: 70 },
                meals: [{ id: 'm1', name: 'Oats', calories: 300, timestamp: '2026-11-02T08:00:00.000Z' }],
            },
        },
        customFoods: [{ id: 'cf-1', name: 'Shake', calories: 200 }], favorites: [], savedMeals: [],
    },
    bodyMeasurements: [{ id: 'bm-1', date: '2026-11-01', unit: 'imperial', weight: 180 }],
    customExercises: [{ id: 'ce-1', name: 'Sled push' }],
    achievements: {
        totalPlansGenerated: 12, currentStreak: 6, longestStreak: 9, weeklyGoal: 4, weeklyProgress: 3,
        userName: 'Old name', unlockedBadges: ['first_plan', 'plans_10', 'not_a_badge'], newBadges: ['plans_10'],
    },
    exercisePreferences: {
        favorites: ['ex-1', 'ex-2', 42],
        collections: { c1: { id: 'c1', name: 'Legs', exerciseIds: ['ex-1'], createdAt: '2026-11-01T00:00:00.000Z' }, bad: { id: 1 } },
        filterPresets: { p1: { muscle: 'chest' } },
        recentlyViewed: ['ex-9'],
        settings: { haptics: false },
    },
    consent: { analytics: true },
    account: { email: 'a@b.c' },
});

describe('parseBackup', () => {
    it.each([
        ['not json', 'nope', 'not_json'],
        ['a different JSON file', '{"hello":1}', 'not_a_backup'],
        ['an array', '[]', 'not_a_backup'],
        ['a newer version', '{"exportVersion":99}', 'too_new'],
        ['version 1', '{"exportVersion":1}', 'too_old'],
    ])('rejects %s', (_label, text, code) => {
        expect(() => parseBackup(text)).toThrowError(BackupError);
        try { parseBackup(text); } catch (error) { expect((error as BackupError).code).toBe(code); }
    });

    it('accepts a v2 and a v3 backup', () => {
        expect(parseBackup('{"exportVersion":2}')).toEqual({ exportVersion: 2 });
        expect(parseBackup(JSON.stringify(backup())).exportVersion).toBe(3);
    });
});

describe('restoreFromBackup', () => {
    beforeEach(resetStores);
    afterEach(resetStores);

    it('restores each section into an empty device and drops malformed entries', () => {
        const summary = restoreFromBackup(backup());
        const plans = usePlanStore.getState();
        expect(plans.currentPlan?.id).toBe('plan-1');
        expect(plans.planHistory.map((p) => p.id).sort()).toEqual(['plan-0', 'plan-1']);
        expect(plans.workoutLogs.map((l) => l.id)).toEqual(['log-2', 'log-1']);
        expect(useNutritionStore.getState().history['2026-11-02'].meals[0].name).toBe('Oats');
        expect(useNutritionStore.getState().customFoods).toHaveLength(1);
        expect(useNutritionStore.getState().targets?.calories).toBe(2500);
        expect(useMeasurementsStore.getState().measurements).toHaveLength(1);
        expect(useReadinessStore.getState().logs).toHaveLength(1);
        expect(useCustomExerciseStore.getState().customExercises).toHaveLength(1);
        expect(summary.added.workoutLogs).toBe(2);
        expect(summary.added.plans).toBe(2);
    });

    it('restores badges and favourites, takes the best numbers, and leaves live progress alone', () => {
        useAchievementStore.setState({ unlockedBadges: ['first_plan'], longestStreak: 20, currentStreak: 2, userName: 'Me' });
        usePreferencesStore.setState({ favorites: ['ex-2'] });
        const summary = restoreFromBackup(backup());
        const a = useAchievementStore.getState();
        expect(a.unlockedBadges.sort()).toEqual(['first_plan', 'plans_10']);
        expect(a.longestStreak).toBe(20);
        expect(a.totalPlansGenerated).toBe(12);
        expect(a.currentStreak).toBe(2);
        expect(a.userName).toBe('Me');
        expect(a.newBadges).toEqual([]);
        const p = usePreferencesStore.getState();
        expect(p.favorites.sort()).toEqual(['ex-1', 'ex-2']);
        expect(Object.keys(p.collections)).toEqual(['c1']);
        expect(p.filterPresets).toHaveProperty('p1');
        expect(p.recentlyViewed).toEqual([]);
        expect(summary.added.badges).toBe(1);
        expect(summary.added.favorites).toBe(3);
    });

    it('queues restored favourites, collections and presets so a failed upload is retried and counted as unsynced', () => {
        // No cloud configured in tests, so the upload can't run and nothing clears the queue.
        usePreferencesStore.setState({ favorites: ['ex-2'], offlineQueue: [] });
        restoreFromBackup(backup());
        const queue = usePreferencesStore.getState().offlineQueue;
        expect(queue.filter((a) => a.type === 'favorite').map((a) => a.payload)).toEqual(['ex-1']);
        expect(queue.filter((a) => a.type === 'collection')).toHaveLength(1);
        expect(queue.some((a) => a.type === 'settings')).toBe(true);

        // Restoring again adds nothing, so nothing more is queued.
        const before = usePreferencesStore.getState().offlineQueue.length;
        restoreFromBackup(backup());
        expect(usePreferencesStore.getState().offlineQueue).toHaveLength(before);
    });

    it('is idempotent: a second restore adds nothing', () => {
        restoreFromBackup(backup());
        const second = restoreFromBackup(backup());
        expect(Object.values(second.added).every((n) => n === 0)).toBe(true);
        expect(usePlanStore.getState().workoutLogs).toHaveLength(2);
    });

    it('keeps what the device already has', () => {
        usePlanStore.setState({ currentPlan: { id: 'mine', createdAt: new Date(), workoutDays: [] } as never });
        useNutritionStore.setState({ targets: { calories: 1800, protein: 120, carbs: 200, fats: 50 } });
        restoreFromBackup(backup());
        expect(usePlanStore.getState().currentPlan?.id).toBe('mine');
        expect(usePlanStore.getState().planHistory.map((p) => p.id).sort()).toEqual(['plan-0', 'plan-1']);
        expect(useNutritionStore.getState().targets?.calories).toBe(1800);
    });

    it('never drops records the device already has when the list is full', () => {
        const existing = Array.from({ length: 1000 }, (_, i) => ({
            ...log(`old-${i}`, '2026-01-01T10:00:00.000Z'),
            startedAt: new Date('2026-01-01T10:00:00.000Z'),
            completedAt: new Date('2026-01-01T10:00:00.000Z'),
        }));
        usePlanStore.setState({ workoutLogs: existing as never });
        const summary = restoreFromBackup(backup());
        const ids = usePlanStore.getState().workoutLogs.map((l) => l.id);
        expect(ids).toHaveLength(1000);
        expect(ids.every((id) => id.startsWith('old-'))).toBe(true);
        expect(summary.added.workoutLogs).toBe(0);
    });

    it('round-trips an export built from the live stores', () => {
        restoreFromBackup(backup());
        const exported = JSON.parse(JSON.stringify(buildUserDataExport(collectUserDataExportSources())));
        resetStores();
        restoreFromBackup(parseBackup(JSON.stringify(exported)));
        expect(usePlanStore.getState().workoutLogs).toHaveLength(2);
        expect(useNutritionStore.getState().history['2026-11-02']).toBeDefined();
    });
});
