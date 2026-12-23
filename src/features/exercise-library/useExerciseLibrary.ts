import { useEffect, useSyncExternalStore } from 'react';
import {
  getExerciseLibraryState,
  loadExerciseLibrary,
  subscribeToExerciseLibrary,
  syncExerciseLibrary,
} from './service';

export function useExerciseLibrary({ loadOnMount = 'always' }: {
  loadOnMount?: 'always' | 'if-needed';
} = {}) {
  const state = useSyncExternalStore(
    subscribeToExerciseLibrary,
    getExerciseLibraryState,
    getExerciseLibraryState
  );

  useEffect(() => {
    if (loadOnMount === 'always' || getExerciseLibraryState().syncStatus === 'loading') {
      void loadExerciseLibrary();
    }
  }, [loadOnMount]);

  return {
    ...state,
    refresh: (force = false) => syncExerciseLibrary({ force }),
  };
}
