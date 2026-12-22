import type { ExerciseLog } from '@/types/fitness';

export interface ActiveWorkout {
  planId: string;
  dayIndex: number;
  dayName: string;
  startedAt: Date;
  exercises: ExerciseLog[];
  priorSets?: ExerciseLog[];
  excluded?: string[];
  replacements?: Record<number, import('@/types/fitness').ExercisePrescription>;
  currentExerciseIndex: number;
  currentSetIndex: number;
  restTimerEndTime: number | null;
}
