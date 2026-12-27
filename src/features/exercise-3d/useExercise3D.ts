import { useEffect, useState } from 'react';
import type { ExerciseLibraryRecord } from '@/features/exercise-library/types';
import { getExercise3DBaseUrl, isExercise3DEnabled } from '@/lib/featureFlags';
import {
  getPinnedMotionExercise,
  loadMotionCatalog,
  type MotionExercise,
} from './motionCatalog';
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

/**
 * Resolves 3D availability without contacting the remote asset server for any
 * exercise in `pinnedMotionManifest.json`. Network fetches only occur when the
 * user explicitly opens the 3D tab (or for unbundled experimental motion IDs).
 */
export function useExercise3D(
  exercise: Pick<ExerciseLibraryRecord, 'id' | 'slug'> | null
): Exercise3DAvailability {
  const enabled = isExercise3DEnabled();
  const baseUrl = enabled ? getExercise3DBaseUrl() : null;
  const motionId = enabled ? resolveExercise3DMotionId(exercise) : null;
  const webglOk = enabled && motionId !== null && isWebGLSupported();
  const eligible = Boolean(enabled && baseUrl && motionId && webglOk);

  const pinnedMotion = eligible && motionId ? getPinnedMotionExercise(motionId) : null;

  const [remoteResolved, setRemoteResolved] = useState<{
    key: string;
    motion: MotionExercise | null;
  } | null>(null);

  // Only fetch remote catalog.json when an ID is not in the static manifest.
  const remoteKey =
    eligible && !pinnedMotion && baseUrl && motionId ? `${baseUrl}::${motionId}` : null;

  useEffect(() => {
    if (!remoteKey || !baseUrl || !motionId) {
      setRemoteResolved(null);
      return;
    }

    let cancelled = false;

    loadMotionCatalog(baseUrl)
      .then((catalog) => {
        if (cancelled) return;
        setRemoteResolved({
          key: remoteKey,
          motion: catalog.get(motionId) ?? null,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setRemoteResolved({
          key: remoteKey,
          motion: null,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [baseUrl, motionId, remoteKey]);

  if (!eligible || !baseUrl) {
    return UNAVAILABLE;
  }

  if (pinnedMotion) {
    return {
      status: 'ready',
      motion: pinnedMotion,
      baseUrl,
    };
  }

  if (!remoteKey || !remoteResolved || remoteResolved.key !== remoteKey) {
    return {
      status: 'loading',
      motion: null,
      baseUrl,
    };
  }

  if (!remoteResolved.motion) {
    return UNAVAILABLE;
  }

  return {
    status: 'ready',
    motion: remoteResolved.motion,
    baseUrl,
  };
}
