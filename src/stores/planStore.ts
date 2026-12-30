import { matchesSetup, movementId } from '@/lib/equipmentRules';
import { replacePrescription, swapInSession, usedMovements } from '@/lib/workoutSwap';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { toast } from 'sonner';
import type {
  Plan,
  Exercise,
  ExercisePrescription,
  WorkoutLog,
  ExerciseLog,
  SetLog,
  ProgressionRecommendation,
  WeeklySummary,
  PersonalRecord,
  WeightUnit,
  PerceivedDifficulty,
} from '@/types/fitness';
import { markDirty } from '@/lib/sync/outbox';
import { postWorkoutToCircles, postPRToCircles } from '@/lib/circleActivity';
import type { ActiveWorkout } from '@/stores/planStore.types';
import {
  applyRecommendationsToPlan,
  buildProgressionRecommendations,
  buildWeeklyPlanSummary,
  buildWorkoutLog,
  detectNewPersonalRecords,
  findLastExercisePerformance,
} from '@/lib/plans/planAnalytics';
import { removePlanFromHistory, upsertPlanHistory } from '@/lib/plans/planSyncService';
import { createUserDataStorage } from '@/lib/storage/appStorage';
import { hydrationTracking, waitForHydration } from '@/lib/storage/hydration';
import { isFeatureEnabled } from '@/lib/featureFlags';
import { track } from '@/lib/analytics/track';
import { moveBlock } from '@/lib/workoutOrder';
import {
  MAX_PERSONAL_RECORDS,
  MAX_WORKOUT_LOGS,
  PLAN_STORE_NAME,
  PLAN_STORE_VERSION,
  pickPersistedPlanState,
  sanitizePlanPersistedState,
  type PersistedPlanState,
} from '@/stores/planStore.persistence';

// Helper for async operations with error handling

// ============================================
// ACTIVE WORKOUT STATE
// ============================================

async function recordWorkoutForAchievements(): Promise<void> {
  try {
    const [{ useAchievementStore }, { announceNewBadges }] = await Promise.all([
      import('@/stores/achievementStore'),
      import('@/lib/achievements/announceBadges'),
    ]);
    // Changes made before saved achievements finish loading would be overwritten.
    await waitForHydration(useAchievementStore, 'fitwizard-achievements');
    const achievements = useAchievementStore.getState();
    const unlockedBadges = achievements.updateStreak();
    achievements.incrementWeeklyProgress();
    announceNewBadges(unlockedBadges);
  } catch (error) {
    console.error('Failed to update streak and weekly goal:', error);
  }
}

// What is saved on the device, and how it's checked on load, lives in
// planStore.persistence.ts (ADR 11: local-first user data).

// ============================================
// PLAN STATE INTERFACE
// ============================================

interface PlanState {
  // Existing plan state
  currentPlan: Plan | null;
  planHistory: Plan[];

  // NEW: Workout logging state
  workoutLogs: WorkoutLog[];
  currentWeek: number;
  activeWorkout: ActiveWorkout | null;
  personalRecords: PersonalRecord[];
  preferredWeightUnit: WeightUnit;

  // Existing actions
  setCurrentPlan: (plan: Plan) => void;
  clearCurrentPlan: () => void;
  savePlanToHistory: (plan: Plan) => void;
  deletePlanFromHistory: (planId: string) => void;
  getPlanById: (planId: string) => Plan | undefined;
  updateExercisePrescription: (
    dayIndex: number,
    exerciseIndex: number,
    updates: Partial<Pick<ExercisePrescription, 'sets' | 'reps' | 'rir' | 'restSeconds' | 'notes'>>
  ) => void;
  /** Reorders a day; see workoutOrder.ts. Ignored while that day is being trained. */
  moveExerciseBlock: (planId: string, dayIndex: number, from: number, to: number) => void;
  swapExercise: (
    dayIndex: number,
    exerciseIndex: number,
    newExercise: Exercise,
    options?: { planId: string; session?: boolean; permanent?: boolean; excluded?: string[] }
  ) => (() => boolean) | undefined;

  // NEW: Workout logging actions
  startWorkout: (planId: string, dayIndex: number) => void;
  cancelWorkout: () => void;
  logSet: (exerciseIndex: number, setLog: SetLog) => void;
  skipExercise: (exerciseIndex: number, reason?: string) => void;
  completeWorkout: (perceivedDifficulty: PerceivedDifficulty, notes?: string) => WorkoutLog | null;

  // NEW: Timer actions
  startRestTimer: (durationSeconds: number) => void;
  cancelRestTimer: () => void;
  adjustRestTimer: (seconds: number) => void;

  // NEW: Analytics actions
  getWorkoutLogsForPlan: (planId: string) => WorkoutLog[];
  getWeeklySummary: (planId: string, weekNumber: number) => WeeklySummary | null;
  getProgressionRecommendations: () => ProgressionRecommendation[];
  applyProgressionRecommendations: (recommendations: ProgressionRecommendation[]) => void;

  // NEW: Preferences
  setPreferredWeightUnit: (unit: WeightUnit) => void;
  setCurrentWeek: (week: number) => void;

  // NEW: History
  getLastPerformance: (exerciseId: string) => ExerciseLog | null;
}

// ============================================
// STORE IMPLEMENTATION
// ============================================

export const usePlanStore = create<PlanState>()(
  persist<PlanState, [], [], PersistedPlanState>(
    (set, get) => ({
      // Initial state
      currentPlan: null,
      planHistory: [],
      workoutLogs: [],
      currentWeek: 1,
      activeWorkout: null,
      personalRecords: [],
      preferredWeightUnit: 'lbs',

      // ========================================
      // EXISTING ACTIONS
      // ========================================

      setCurrentPlan: (plan) => set({ currentPlan: plan }),

      clearCurrentPlan: () => set({ currentPlan: null }),

      // Cloud sync picks this up through the plans collection (src/lib/sync/collections).
      savePlanToHistory: (plan) => {
        set((state) => ({
          planHistory: upsertPlanHistory(state.planHistory, plan),
        }));
      },

      deletePlanFromHistory: (planId) => {
        set((state) => ({
          planHistory: removePlanFromHistory(state.planHistory, planId),
          currentPlan: state.currentPlan?.id === planId ? null : state.currentPlan,
          // Also clean up workout logs for this plan
          workoutLogs: state.workoutLogs.filter((log) => log.planId !== planId),
        }));
        // A real delete: the plans collection doesn't treat history drops as deletes.
        markDirty('plans', planId, { deleted: true });
      },

      getPlanById: (planId) => {
        const { currentPlan, planHistory } = get();
        if (currentPlan?.id === planId) return currentPlan;
        return planHistory.find((p) => p.id === planId);
      },

      updateExercisePrescription: (dayIndex, exerciseIndex, updates) => {
        set((state) => {
          if (!state.currentPlan) return state;

          const newWorkoutDays = state.currentPlan.workoutDays.map((day, dIdx) => {
            if (dIdx !== dayIndex) return day;

            const newExercises = day.exercises.map((ex, eIdx) => {
              if (eIdx !== exerciseIndex) return ex;
              return { ...ex, ...updates };
            });

            return { ...day, exercises: newExercises };
          });

          const updatedPlan = { ...state.currentPlan, workoutDays: newWorkoutDays };

          return { currentPlan: updatedPlan, planHistory: upsertPlanHistory(state.planHistory, updatedPlan) };
        });
      },

      moveExerciseBlock: (planId, dayIndex, from, to) => {
        const { currentPlan, planHistory, activeWorkout } = get();
        const plan = get().getPlanById(planId);
        const day = plan?.workoutDays[dayIndex];
        // The workout in progress counts exercises by position.
        if (!plan || !day || (activeWorkout?.planId === planId && activeWorkout.dayIndex === dayIndex)) return;
        const exercises = moveBlock(day.exercises, from, to);
        if (exercises === day.exercises) return;
        const updatedPlan = {
          ...plan,
          workoutDays: plan.workoutDays.map((item, index) => (index === dayIndex ? { ...day, exercises } : item)),
        };
        set({
          currentPlan: currentPlan?.id === planId ? updatedPlan : currentPlan,
          planHistory: upsertPlanHistory(planHistory, updatedPlan),
        });
      },

      swapExercise: (dayIndex, index, next, options) => {
        const { currentPlan, planHistory, activeWorkout } = get();
        const plan = options ? get().getPlanById(options.planId) : currentPlan;
        const day = plan?.workoutDays[dayIndex];
        if (!plan || !day?.exercises[index]) return;
        const live =
          activeWorkout?.planId === plan.id && activeWorkout.dayIndex === dayIndex ? activeWorkout : null;
        if (options?.session && !live) return;
        const excluded = [...new Set([...(live?.excluded ?? []), ...(options?.excluded ?? [])])];
        const { equipment, constraints, experienceLevel } = plan.selections;
        if (
          !matchesSetup(
            next,
            equipment.filter((item) => !excluded.includes(item)),
            constraints,
            experienceLevel
          )
        )
          return;
        if (
          usedMovements(day.exercises, live?.replacements).includes(movementId(next))
        )
          return;
        const replacement = replacePrescription(day.exercises[index], next, plan.selections);
        const updatedActive = live ? swapInSession(live, index, replacement, excluded) : activeWorkout;
        if (live && updatedActive === live) return;
        const permanent = !options?.session || options.permanent;
        const updatedDay = {
          ...day,
          exercises: day.exercises.map((item, i) => (i === index ? replacement : item)),
        };
        const updatedPlan = {
          ...plan,
          workoutDays: plan.workoutDays.map((item, i) => (i === dayIndex ? updatedDay : item)),
        };
        const history = permanent ? upsertPlanHistory(planHistory, updatedPlan) : planHistory;
        const current = permanent && currentPlan?.id === plan.id ? updatedPlan : currentPlan;
        set({ activeWorkout: updatedActive, currentPlan: current, planHistory: history });
        return () => {
          const state = get();
          if (
            state.activeWorkout !== updatedActive ||
            state.planHistory !== history ||
            state.currentPlan !== current
          )
            return false;
          set({ activeWorkout, currentPlan, planHistory });
          return true;
        };
      },

      // ========================================
      // WORKOUT LOGGING ACTIONS
      // ========================================

      startWorkout: (planId, dayIndex) => {
        const plan = get().getPlanById(planId);
        if (!plan) return;

        const day = plan.workoutDays[dayIndex];
        if (!day) return;

        // Initialize exercise logs with empty sets based on prescription
        const exercises: ExerciseLog[] = day.exercises.map((prescription) => ({
          exerciseId: prescription.exercise.id,
          exerciseName: prescription.exercise.name,
          sets: Array.from({ length: prescription.sets }, (_, i) => ({
            setNumber: i + 1,
            weight: 0,
            weightUnit: get().preferredWeightUnit,
            reps: 0,
            rir: prescription.rir,
            completed: false,
          })),
          skipped: false,
        }));

        set({
          activeWorkout: {
            planId,
            dayIndex,
            dayName: day.name,
            startedAt: new Date(),
            exercises,
            currentExerciseIndex: 0,
            currentSetIndex: 0,
            restTimerEndTime: null,
          },
        });
        track('workout_started', { exercise_count: exercises.length });
      },

      cancelWorkout: () => {
        set({ activeWorkout: null });
      },

      logSet: (exerciseIndex, setLog) => {
        set((state) => {
          if (!state.activeWorkout) return state;

          const exercises = [...state.activeWorkout.exercises];
          const exercise = { ...exercises[exerciseIndex] };
          const sets = [...exercise.sets];

          sets[setLog.setNumber - 1] = setLog;
          exercise.sets = sets;
          exercises[exerciseIndex] = exercise;

          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises,
              currentSetIndex: setLog.setNumber,
            },
          };
        });
      },

      skipExercise: (exerciseIndex, reason?) => {
        set((state) => {
          if (!state.activeWorkout) return state;

          const exercises = [...state.activeWorkout.exercises];
          exercises[exerciseIndex] = {
            ...exercises[exerciseIndex],
            skipped: true,
            skipReason: reason,
          };

          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises,
              currentExerciseIndex: exerciseIndex + 1,
              currentSetIndex: 0,
            },
          };
        });
      },

      // TIMER ACTIONS
      startRestTimer: (durationSeconds) => {
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              restTimerEndTime: Date.now() + durationSeconds * 1000,
            },
          };
        });
      },

      cancelRestTimer: () => {
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              restTimerEndTime: null,
            },
          };
        });
      },

      adjustRestTimer: (seconds) => {
        set((state) => {
          if (!state.activeWorkout || !state.activeWorkout.restTimerEndTime) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              restTimerEndTime: state.activeWorkout.restTimerEndTime + seconds * 1000,
            },
          };
        });
      },

      completeWorkout: (perceivedDifficulty, notes) => {
        const { activeWorkout, workoutLogs } = get();
        if (!activeWorkout) return null;

        try {
          const workoutLog = buildWorkoutLog(
            { ...activeWorkout, exercises: [...(activeWorkout.priorSets ?? []), ...activeWorkout.exercises] },
            perceivedDifficulty,
            notes
          );
          const newPRs = detectNewPersonalRecords(workoutLog, workoutLogs);

          set((state) => ({
            workoutLogs: [workoutLog, ...state.workoutLogs].slice(0, MAX_WORKOUT_LOGS),
            activeWorkout: null,
            personalRecords: [...newPRs, ...state.personalRecords].slice(0, MAX_PERSONAL_RECORDS),
          }));

          // Streak and weekly goal count finished workouts. Loaded on demand
          // so the badge catalogue stays out of the start-up bundle.
          void recordWorkoutForAchievements();
          track('workout_completed', {
            exercise_count: workoutLog.exercises.length,
            duration_min: workoutLog.duration,
          });

          if (isFeatureEnabled('circles')) {
            // Post workout to user's circles (fire-and-forget)
            postWorkoutToCircles({
              workoutName: workoutLog.dayName,
              duration: workoutLog.duration,
              exerciseCount: workoutLog.exercises.length,
              totalVolume: workoutLog.totalVolume,
            }).catch((err) => console.error('Failed to post workout to circles:', err));

            // Post any new PRs to circles
            if (newPRs.length > 0) {
              for (const pr of newPRs) {
                postPRToCircles({
                  exerciseName: pr.exerciseName,
                  oldValue: pr.previousValue || 0,
                  newValue: pr.newValue,
                  prType: pr.type as 'weight' | 'reps' | 'volume',
                }).catch((err) => console.error('Failed to post PR to circles:', err));
              }
            }
          }

          return workoutLog;
        } catch (error) {
          console.error('Error completing workout:', error);
          toast.error('Failed to complete workout');
          return null;
        }
      },

      // ========================================
      // ANALYTICS ACTIONS
      // ========================================

      getWorkoutLogsForPlan: (planId) => {
        return get().workoutLogs.filter((log) => log.planId === planId);
      },

      getWeeklySummary: (planId, weekNumber) => {
        return buildWeeklyPlanSummary(
          planId,
          weekNumber,
          get().workoutLogs,
          get().personalRecords,
          get().getPlanById(planId) ?? null
        );
      },

      getProgressionRecommendations: () => {
        return buildProgressionRecommendations(get().currentPlan, get().workoutLogs);
      },

      applyProgressionRecommendations: (recommendations) => {
        set((state) => {
          if (!state.currentPlan) return state;

          const updatedPlan = applyRecommendationsToPlan(
            state.currentPlan,
            recommendations,
            state.preferredWeightUnit
          );

          return { currentPlan: updatedPlan, planHistory: upsertPlanHistory(state.planHistory, updatedPlan) };
        });
        toast.success('Progression recommendations applied');
      },

      // ========================================
      // PREFERENCES
      // ========================================

      setPreferredWeightUnit: (unit) => set({ preferredWeightUnit: unit }),

      setCurrentWeek: (week) => set({ currentWeek: Math.max(1, Math.min(4, week)) }),

      getLastPerformance: (exerciseId) => {
        return findLastExercisePerformance(get().workoutLogs, exerciseId);
      },
    }),
    {
      name: PLAN_STORE_NAME,
      version: PLAN_STORE_VERSION,
      storage: createUserDataStorage<PersistedPlanState>(),
      partialize: pickPersistedPlanState,
      // Older saved shapes are checked field by field in merge(), so no
      // conversion is needed here: v1 data keeps currentWeek and the unit.
      migrate: (persistedState) => persistedState as PersistedPlanState,
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...sanitizePlanPersistedState(persistedState),
      }),
      ...hydrationTracking(PLAN_STORE_NAME),
    }
  )
);