export {
  MotionExerciseSchema,
  MotionMistakeSchema,
  MotionMuscleSchema,
  getPinnedMotionExercise,
  loadMotionCatalog,
  parseMotionCatalog,
  resetMotionCatalogCacheForTests,
} from './motionCatalog';
export type { MotionExercise, MotionMistake, MotionMuscle } from './motionCatalog';
export { EXERCISE_3D_MOTION_MAP, resolveExercise3DMotionId } from './motionMap';
export type { Exercise3DRef } from './motionMap';
export { findMatchingMotionMuscleIndex, mapMotionMuscleToAnatomyKeys } from './muscles';
export { useExercise3DBodyPref } from './bodyPrefs';
export { useExercise3D } from './useExercise3D';
export type { Exercise3DAvailability } from './useExercise3D';
export { isWebGLSupported, resetWebGLSupportCacheForTests } from './webgl';
