import { getExercise3DBaseUrl, isExercise3DEnabled } from '@/lib/featureFlags';
import { getPinnedMotionExercise, type MotionExercise } from './motionCatalog';
import { resolveExercise3DMotionId, type Exercise3DRef } from './motionMap';
import { isWebGLSupported } from './webgl';

export interface AvailableExercise3D {
  motion: MotionExercise;
  baseUrl: string;
}

/** Synchronous, network-free 3D lookup for surfaces that list many exercises. */
export function getAvailableExercise3D(
  exercise: Exercise3DRef | null | undefined
): AvailableExercise3D | null {
  if (!isExercise3DEnabled()) return null;
  const baseUrl = getExercise3DBaseUrl();
  const motionId = resolveExercise3DMotionId(exercise);
  const motion = motionId ? getPinnedMotionExercise(motionId) : null;
  return baseUrl && motion && isWebGLSupported() ? { motion, baseUrl } : null;
}

/** The same checks for a movement picked from the full list. */
export function getBrowsedExercise3D(motion: MotionExercise): AvailableExercise3D | null {
  if (!isExercise3DEnabled()) return null;
  const baseUrl = getExercise3DBaseUrl();
  return baseUrl && isWebGLSupported() ? { motion, baseUrl } : null;
}
