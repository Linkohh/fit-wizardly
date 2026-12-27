import { useEffect, useState } from 'react';
import type { ExerciseLibraryRecord } from '@/features/exercise-library/types';
import { getExercise3DBaseUrl, isExercise3DEnabled } from '@/lib/featureFlags';
import { loadMotionCatalog, type MotionExercise } from './motionCatalog';
import { resolveExercise3DMotionId } from './motionMap';
import { isWebGLSupported } from './webgl';

export type Exercise3DAvailability =
  | {
      status: 'unavailable';
      motion: null;
      baseUrl: null;
    }
  | {
      status: 'loading';
      motion: null;
      baseUrl: string;
    }
  | {
      status: 'ready';
      motion: MotionExercise;
      baseUrl: string;
    };

const UNAVAILABLE: Exercise3DAvailability = {
  status: 'unavailable',
  motion: null,
  baseUrl: null,
};

export function useExercise3D(exercise: ExerciseLibraryRecord | null): Exercise3DAvailability {
  const enabled = isExercise3DEnabled();
  const baseUrl = enabled ? getExercise3DBaseUrl() : null;
  const motionId = enabled ? resolveExercise3DMotionId(exercise) : null;
  const webglOk = enabled && motionId !== null && isWebGLSupported();
  const eligible = Boolean(enabled && baseUrl && motionId && webglOk);

  const [resolved, setResolved] = useState<{
    key: string;
    motion: MotionExercise | null;
  } | null>(null);

  const requestKey = eligible && baseUrl && motionId ? `${baseUrl}::${motionId}` : null;

  useEffect(() => {
    if (!requestKey || !baseUrl || !motionId) {
      setResolved(null);
      return;
    }

    let cancelled = false;

    loadMotionCatalog(baseUrl)
      .then((catalog) => {
        if (cancelled) return;
        setResolved({
          key: requestKey,
          motion: catalog.get(motionId) ?? null,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setResolved({
          key: requestKey,
          motion: null,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [baseUrl, motionId, requestKey]);

  if (!eligible || !baseUrl || !requestKey) {
    return UNAVAILABLE;
  }

  if (!resolved || resolved.key !== requestKey) {
    return {
      status: 'loading',
      motion: null,
      baseUrl,
    };
  }

  if (!resolved.motion) {
    return UNAVAILABLE;
  }

  return {
    status: 'ready',
    motion: resolved.motion,
    baseUrl,
  };
}
