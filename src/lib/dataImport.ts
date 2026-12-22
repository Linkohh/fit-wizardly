/**
 * Restores a backup made by "Export Data (JSON)" (see dataExport.ts).
 *
 * Restoring only ADDS: anything already on the device stays as it is, and items
 * are matched by id (nutrition days by date), so restoring the same file twice
 * changes nothing. Each section is checked with the same sanitizers the stores
 * use when they read saved data, so a malformed entry is dropped, never thrown.
 *
 * Restored: plans and history, workout logs, personal records, nutrition,
 * body measurements, readiness check-ins, custom exercises, earned badges
 * (with the best streak and plan count) and exercise favourites, collections
 * and filter presets.
 * Not restored, on purpose: the account (sign in again), privacy consent (the
 * welcome notice asks again), the in-progress workout, the wizard draft,
 * onboarding answers, device settings (haptics, sounds, motion), recently
 * viewed exercises, and the current streak and weekly progress, which only
 * make sense for the days they were earned.
 */

import { z } from 'zod';
import { usePlanStore } from '@/stores/planStore';
import { MAX_PERSONAL_RECORDS, MAX_WORKOUT_LOGS, sanitizePlanPersistedState } from '@/stores/planStore.persistence';
import { useNutritionStore } from '@/stores/nutritionStore';
import { sanitizeNutritionPersistedState } from '@/stores/nutritionStore.persistence';
import { sanitizeMeasurements, useMeasurementsStore } from '@/stores/measurementsStore';
import { sanitizeReadinessEntry, useReadinessStore } from '@/stores/readinessStore';
import { sanitizeCustomExercise, useCustomExerciseStore } from '@/stores/customExerciseStore';
import { sanitizeAchievementState, useAchievementStore } from '@/stores/achievementStore';
import { usePreferencesStore } from '@/stores/preferencesStore';
import type { ExerciseCollection } from '@/types/supabase';
import { isRecord, sanitizeList, sanitizeStringList } from '@/lib/storage/sanitize';
import { USER_DATA_EXPORT_VERSION } from '@/lib/dataExport';

/** A real backup is a few hundred KB; this stops a wrong file from being read into memory. */
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
/** Version 1 backups never existed in the app; version 2 is the oldest. */
export const MIN_SUPPORTED_BACKUP_VERSION = 2;

const BackupEnvelopeSchema = z.object({
    exportVersion: z.number().int().min(1),
    exportedAt: z.string().optional(),
});

export type BackupErrorCode = 'too_large' | 'not_json' | 'not_a_backup' | 'too_new' | 'too_old';

export class BackupError extends Error {
    constructor(public readonly code: BackupErrorCode, message: string) {
        super(message);
        this.name = 'BackupError';
    }
}

/** How many new items a restore adds (and how many it skips because the device already has them). */
export interface RestoreCounts {
    plans: number;
    workoutLogs: number;
    personalRecords: number;
    nutritionDays: number;
    foods: number;
    measurements: number;
    readinessCheckIns: number;
    customExercises: number;
    badges: number;
    favorites: number;
}

export interface RestoreSummary {
    added: RestoreCounts;
    skipped: number;
    total: number;
}

const EMPTY_COUNTS: RestoreCounts = {
    plans: 0,
    workoutLogs: 0,
    personalRecords: 0,
    nutritionDays: 0,
    foods: 0,
    measurements: 0,
    readinessCheckIns: 0,
    customExercises: 0,
    badges: 0,
    favorites: 0,
};

/** Items in `incoming` whose key is not in `existing` (and not repeated within `incoming`). */
function missingByKey<T>(existing: readonly T[], incoming: readonly T[], keyOf: (item: T) => string): T[] {
    const seen = new Set(existing.map(keyOf));
    const missing: T[] = [];
    for (const item of incoming) {
        const key = keyOf(item);
        if (seen.has(key)) continue;
        seen.add(key);
        missing.push(item);
    }
    return missing;
}

function sanitizeCollection(value: unknown): ExerciseCollection | null {
    if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string') return null;
    return {
        id: value.id,
        name: value.name,
        color: typeof value.color === 'string' ? value.color : undefined,
        exerciseIds: sanitizeStringList(value.exerciseIds),
        createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date(0).toISOString(),
    };
}

/** Parses and checks the text of a backup file. Throws `BackupError` with a code the UI can explain. */
export function parseBackup(text: string): Record<string, unknown> {
    if (text.length > MAX_BACKUP_BYTES) {
        throw new BackupError('too_large', 'Backup file is too large');
    }
    let json: unknown;
    try {
        json = JSON.parse(text);
    } catch {
        throw new BackupError('not_json', 'Backup file is not valid JSON');
    }
    const envelope = BackupEnvelopeSchema.safeParse(json);
    if (!envelope.success || !isRecord(json)) {
        throw new BackupError('not_a_backup', 'This file is not a FitWizard backup');
    }
    if (envelope.data.exportVersion > USER_DATA_EXPORT_VERSION) {
        throw new BackupError('too_new', 'This backup was made by a newer version of the app');
    }
    if (envelope.data.exportVersion < MIN_SUPPORTED_BACKUP_VERSION) {
        throw new BackupError('too_old', 'This backup is too old to restore');
    }
    return json;
}

/**
 * Adds everything in the backup that the device doesn't already have.
 * Returns what was added. Stores update through the same `setState` the app
 * uses, so saving to the device and cloud sync pick the changes up as usual.
 */
export function restoreFromBackup(backup: Record<string, unknown>): RestoreSummary {
    const added: RestoreCounts = { ...EMPTY_COUNTS };
    let total = 0;

    // Plans, workout history and personal records
    const plans = sanitizePlanPersistedState({
        currentPlan: backup.currentPlan,
        planHistory: backup.planHistory,
        workoutLogs: backup.workoutLogs,
        personalRecords: backup.personalRecords,
    });
    const planState = usePlanStore.getState();
    const newPlans = missingByKey(
        [...planState.planHistory, ...(planState.currentPlan ? [planState.currentPlan] : [])],
        [...plans.planHistory, ...(plans.currentPlan ? [plans.currentPlan] : [])],
        (plan) => plan.id,
    );
    // Never push existing records out: the stores cap these lists, so only as many
    // incoming records as there is room for are added (newest first).
    const newLogs = missingByKey(planState.workoutLogs, plans.workoutLogs, (log) => log.id)
        .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime())
        .slice(0, Math.max(0, MAX_WORKOUT_LOGS - planState.workoutLogs.length));
    const newRecords = missingByKey(planState.personalRecords, plans.personalRecords, (record) => record.id)
        .sort((a, b) => b.achievedAt.getTime() - a.achievedAt.getTime())
        .slice(0, Math.max(0, MAX_PERSONAL_RECORDS - planState.personalRecords.length));
    total += plans.planHistory.length + (plans.currentPlan ? 1 : 0) + plans.workoutLogs.length + plans.personalRecords.length;
    // Keep the device's plan if it has one; otherwise the backup's current plan becomes current.
    // Cloud sync reads plan history only, so a restored current plan is kept in history too.
    const restoredCurrent = !planState.currentPlan && plans.currentPlan ? plans.currentPlan : null;
    if (newPlans.length || newLogs.length || newRecords.length || restoredCurrent) {
        usePlanStore.setState((state) => ({
            currentPlan: restoredCurrent ?? state.currentPlan,
            planHistory: [...state.planHistory, ...missingByKey(state.planHistory, newPlans, (plan) => plan.id)],
            workoutLogs: [...state.workoutLogs, ...newLogs].sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime()),
            personalRecords: [...state.personalRecords, ...newRecords].sort((a, b) => b.achievedAt.getTime() - a.achievedAt.getTime()),
        }));
    }
    added.plans = newPlans.length;
    added.workoutLogs = newLogs.length;
    added.personalRecords = newRecords.length;

    // Nutrition
    const nutritionSource = isRecord(backup.nutrition) ? backup.nutrition : {};
    const nutrition = sanitizeNutritionPersistedState(nutritionSource);
    const nutritionState = useNutritionStore.getState();
    const newDays = Object.entries(nutrition.history).filter(([day]) => !nutritionState.history[day]);
    const newCustomFoods = missingByKey(nutritionState.customFoods, nutrition.customFoods, (meal) => meal.id);
    const newFavorites = missingByKey(nutritionState.favorites, nutrition.favorites, (meal) => meal.id);
    const newSavedMeals = missingByKey(nutritionState.savedMeals, nutrition.savedMeals, (meal) => meal.id);
    total +=
        Object.keys(nutrition.history).length +
        nutrition.customFoods.length +
        nutrition.favorites.length +
        nutrition.savedMeals.length;
    if (newDays.length || newCustomFoods.length || newFavorites.length || newSavedMeals.length) {
        useNutritionStore.setState((state) => ({
            history: { ...state.history, ...Object.fromEntries(newDays) },
            customFoods: [...state.customFoods, ...newCustomFoods],
            favorites: [...state.favorites, ...newFavorites],
            savedMeals: [...state.savedMeals, ...newSavedMeals],
        }));
    }
    // Profile and targets only fill gaps: never replace what the device has.
    if ((!nutritionState.profile && nutrition.profile) || (!nutritionState.targets && nutrition.targets)) {
        useNutritionStore.setState((state) => ({
            profile: state.profile ?? nutrition.profile,
            targets: state.targets ?? nutrition.targets,
        }));
    }
    added.nutritionDays = newDays.length;
    added.foods = newCustomFoods.length + newFavorites.length + newSavedMeals.length;

    // Body measurements
    const measurements = sanitizeMeasurements(backup.bodyMeasurements);
    const newMeasurements = missingByKey(useMeasurementsStore.getState().measurements, measurements, (m) => m.id);
    total += measurements.length;
    if (newMeasurements.length) {
        useMeasurementsStore.setState((state) => ({
            measurements: [...state.measurements, ...newMeasurements].sort(
                (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
            ),
        }));
    }
    added.measurements = newMeasurements.length;

    // Readiness check-ins: one per day
    const readiness = sanitizeList(backup.readinessLogs, sanitizeReadinessEntry);
    const newReadiness = missingByKey(useReadinessStore.getState().logs, readiness, (entry) => entry.date);
    total += readiness.length;
    if (newReadiness.length) {
        useReadinessStore.setState((state) => ({ logs: [...state.logs, ...newReadiness] }));
    }
    added.readinessCheckIns = newReadiness.length;

    // Custom exercises
    const customExercises = sanitizeList(backup.customExercises, sanitizeCustomExercise);
    const newExercises = missingByKey(useCustomExerciseStore.getState().customExercises, customExercises, (e) => e.id);
    total += customExercises.length;
    if (newExercises.length) {
        useCustomExerciseStore.setState((state) => ({
            customExercises: [...state.customExercises, ...newExercises],
        }));
    }
    added.customExercises = newExercises.length;

    // Achievements: earned badges are kept for good, so they are added. The best streak and
    // the plan count only ever go up. The current streak, weekly progress and the name are
    // left alone, and restored badges are not announced as new.
    const achievements = sanitizeAchievementState(backup.achievements);
    const achievementState = useAchievementStore.getState();
    const newBadges = achievements.unlockedBadges.filter((id) => !achievementState.unlockedBadges.includes(id));
    total += achievements.unlockedBadges.length;
    if (
        newBadges.length ||
        achievements.longestStreak > achievementState.longestStreak ||
        achievements.totalPlansGenerated > achievementState.totalPlansGenerated
    ) {
        useAchievementStore.setState((state) => ({
            unlockedBadges: [...state.unlockedBadges, ...newBadges.filter((id) => !state.unlockedBadges.includes(id))],
            longestStreak: Math.max(state.longestStreak, achievements.longestStreak),
            totalPlansGenerated: Math.max(state.totalPlansGenerated, achievements.totalPlansGenerated),
        }));
    }
    added.badges = newBadges.length;

    // Exercise favourites, collections and filter presets
    const prefs = usePreferencesStore.getState();
    const exerciseBackup = isRecord(backup.exercisePreferences) ? backup.exercisePreferences : {};
    const incomingFavorites = [...new Set(sanitizeStringList(exerciseBackup.favorites))];
    const incomingCollections = isRecord(exerciseBackup.collections) ? exerciseBackup.collections : {};
    const incomingPresets = isRecord(exerciseBackup.filterPresets) ? exerciseBackup.filterPresets : {};
    const newExerciseFavorites = incomingFavorites.filter((id) => !prefs.favorites.includes(id));
    const newCollections = Object.values(incomingCollections)
        .map(sanitizeCollection)
        .filter((c): c is ExerciseCollection => c !== null && !prefs.collections[c.id]);
    const newPresetKeys = Object.keys(incomingPresets).filter((key) => !(key in prefs.filterPresets));
    total += incomingFavorites.length + Object.keys(incomingCollections).length + Object.keys(incomingPresets).length;
    if (newExerciseFavorites.length || newCollections.length || newPresetKeys.length) {
        usePreferencesStore.setState((state) => ({
            favorites: [...state.favorites, ...newExerciseFavorites],
            collections: { ...state.collections, ...Object.fromEntries(newCollections.map((c) => [c.id, c])) },
            filterPresets: {
                ...state.filterPresets,
                ...Object.fromEntries(newPresetKeys.map((key) => [key, incomingPresets[key]])),
            },
        }));
        // Preferences upload as one record, and the queue is what marks changes as unsynced: it makes a
        // failed or offline upload retry, and sign-out warn. So queue the additions, then try to upload.
        const { _queueAction, syncToCloud } = usePreferencesStore.getState();
        for (const exerciseId of newExerciseFavorites) _queueAction({ type: 'favorite', payload: exerciseId });
        for (const collection of newCollections) {
            _queueAction({ type: 'collection', payload: { action: 'create', collection } });
        }
        // Filter presets have no action type of their own; any queued entry marks the record as pending.
        if (newPresetKeys.length) _queueAction({ type: 'settings', payload: {} });
        void syncToCloud();
    }
    added.favorites = newExerciseFavorites.length + newCollections.length + newPresetKeys.length;

    const addedTotal = Object.values(added).reduce((sum, count) => sum + count, 0);
    return { added, skipped: Math.max(0, total - addedTotal), total };
}

/** Reads a picked file, checks it and restores it. */
export async function restoreFromBackupFile(file: File): Promise<RestoreSummary> {
    if (file.size > MAX_BACKUP_BYTES) {
        throw new BackupError('too_large', 'Backup file is too large');
    }
    return restoreFromBackup(parseBackup(await file.text()));
}
