import { useFoldableStore } from '@/stores/useFoldableStore';

/**
 * Whether the foldable layouts apply: in the native app, or on a browser that
 * reports a fold. Ordinary web keeps its existing layout.
 */
export function useFoldableLayout(): boolean {
  return useFoldableStore(
    (state) =>
      state.isNativeCapacitor ||
      state.posture !== 'flat' ||
      state.segmentCount >= 2 ||
      state.barPlacement !== 'bottom',
  );
}
