// Import shared primitive types for use in this file
import type { ViewType, MuscleGroup, DifficultyLevel, MuscleLayer } from './shared';

// Re-export shared primitive types for external use
export type { ViewType, MuscleGroup, DifficultyLevel, MuscleLayer } from './shared';

// Individual muscle definition
export interface Muscle {
  id: string;
  name: string;
  scientificName: string;
  group: MuscleGroup;
  function: string;
  exercises: string[];
  views: ViewType[];
  // Related muscles that work together
  relatedMuscles: string[];
  // SVG path data for each view
  paths: {
    front?: string;
    back?: string;
    side?: string;
  };
  // Functional muscle relationships (Phase 2 enhancement)
  synergists?: string[];      // Muscles that assist in the same movement
  antagonists?: string[];     // Opposing muscles (e.g., biceps vs triceps)
  stabilizers?: string[];     // Muscles that stabilize during movement
  // Training metadata (Phase 2 enhancement)
  difficulty?: DifficultyLevel;
  compoundPrimary?: boolean;  // Is this a primary mover in compound lifts?
  recoveryHours?: number;     // Typical recovery time (48-72hrs)
  // Side view only: paint order (see SIDE_ORDER); lower renders first
  sideOrder?: number;
  // Side view only: surface or deep layer
  layer?: MuscleLayer;
}

// Muscle group metadata for legend and filtering
export interface MuscleGroupInfo {
  id: MuscleGroup;
  name: string;
  color: string;
  description: string;
}

// Muscle highlight for fatigue/recovery visualization (Phase 3)
export type MuscleHighlightType = 'fatigue' | 'recovered' | 'injury' | 'focus';

export interface MuscleHighlight {
  muscleId: string;
  type: MuscleHighlightType;
  intensity: number;  // 0-100
  label?: string;     // e.g., "Trained 2 days ago"
}

// Component props for the main MuscleSelector
export interface MuscleSelectorProps {
  // Selection state
  selectedMuscles?: string[];
  onSelectionChange?: (muscles: string[]) => void;
  /** IDs to toggle together when a muscle is selected directly on the canvas. */
  getCanvasSelectionIds?: (muscleId: string) => readonly string[] | undefined;
  multiSelect?: boolean;

  // View configuration
  defaultView?: ViewType;
  showSideView?: boolean;

  // Feature toggles
  showHeader?: boolean;   // Show/hide the entire header bar (view switcher, search, controls)
  showSearch?: boolean;
  showLegend?: boolean;
  showTooltip?: boolean;
  /** Preview muscles by holding and sliding a finger on the diagram. */
  enableTouchPreview?: boolean;
  /**
   * How phones show the selected list. `contained` keeps it inside the selector's fixed height
   * (a bottom sheet on Apple phones). `flow` lets it grow below the map so the page scrolls;
   * the parent must not set a fixed height.
   */
  mobileSelectionLayout?: 'contained' | 'flow';
  showInfoPanel?: boolean;
  showSelectionSidebar?: boolean;
  colorByGroup?: boolean;
  showPresets?: boolean;  // Phase 1 enhancement
  hoverIntensity?: 'default' | 'strong';
  headerControlsMode?: 'full' | 'embedded';
  /** '3d' shows a rotatable body, and falls back to the 2D diagram if it cannot. */
  renderMode?: '2d' | '3d';

  // Theming
  theme?: 'light' | 'dark' | 'system';
  accentColor?: string;

  // Callbacks
  onMuscleHover?: (muscle: Muscle | null) => void;
  onMuscleClick?: (muscle: Muscle) => void;
  onInfoRequest?: (muscle: Muscle) => void;
  onViewChange?: (view: ViewType) => void;
  onPresetApply?: (presetId: string, muscleIds: string[]) => void;  // Phase 1 enhancement

  // Integration props (Phase 3 enhancement)
  highlightedMuscles?: MuscleHighlight[];  // External fatigue/recovery data
  disabledMuscles?: string[];              // Muscles that can't be selected (injured, etc.)
  animateHighlights?: boolean;             // Enable pulse animation for highlighted muscles

  // Sizing
  width?: number | string;
  height?: number | string;
  className?: string;
  customViewBox?: string; // Optional override for viewBox (e.g., "0 0 200 220" for upper body)
}

// Tooltip position and state
export interface TooltipState {
  visible: boolean;
  x: number;
  y: number;
  muscle: Muscle | null;
}

// Info panel state
export interface InfoPanelState {
  isOpen: boolean;
  muscle: Muscle | null;
}

// Theme configuration
export interface ThemeConfig {
  mode: 'light' | 'dark';
  colors: {
    background: string;
    surface: string;
    text: string;
    textMuted: string;
    border: string;
    accent: string;
    bodyBase: string;
    bodyOutline: string;
  };
}

// Re-export exercise types
export type {
  Exercise,
  EquipmentType,
  MovementPattern,
  WorkoutSession,
  ExerciseLog,
  SetLog,
} from './exercise';
