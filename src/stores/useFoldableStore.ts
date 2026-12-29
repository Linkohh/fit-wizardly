/**
 * What the app knows about the window and the fold.
 * Written only by `src/lib/foldable/initFoldableRuntime.ts`; not persisted.
 */
import { create } from 'zustand';

export type WindowSizeClass = 'compact' | 'medium' | 'expanded';
export type FoldPosture = 'flat' | 'book' | 'tabletop';
type BarPlacementSide = 'bottom' | 'leading' | 'trailing';

export interface FoldRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface FoldableState {
  windowSizeClass: WindowSizeClass;
  posture: FoldPosture;
  segmentCount: number;
  segments: FoldRect[];
  hingeRect: FoldRect | null;
  barPlacement: BarPlacementSide;
  barInset: number;
  isNativeCapacitor: boolean;
  hasResolvedInitialState: boolean;
}

export const INITIAL_FOLDABLE_STATE: FoldableState = {
  windowSizeClass: 'compact',
  posture: 'flat',
  segmentCount: 1,
  segments: [],
  hingeRect: null,
  barPlacement: 'bottom',
  barInset: 0,
  isNativeCapacitor: false,
  hasResolvedInitialState: false,
};

/** Material 3 width classes: compact below 600px, expanded from 840px. */
export function windowSizeClassFor(atLeast600: boolean, atLeast840: boolean): WindowSizeClass {
  if (atLeast840) return 'expanded';
  return atLeast600 ? 'medium' : 'compact';
}

export const useFoldableStore = create<FoldableState>()(() => INITIAL_FOLDABLE_STATE);
