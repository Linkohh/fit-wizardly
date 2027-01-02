import { getMuscleGroupColor } from '../../../data/muscleGroups';
import { getMuscleById } from '../../../data/muscles';
import type { MuscleHighlight, MuscleLayer } from '../../../types';
import { idsForMeshName } from './meshMap';

export interface AppearanceState {
  layer: MuscleLayer;
  selected: readonly string[];
  hovered: string | null;
  highlights: readonly MuscleHighlight[];
  disabled: readonly string[];
  colorByGroup: boolean;
}

export interface MeshAppearance {
  color: string;
  /** Emissive strength, 0-1: how strongly the muscle is lit. */
  glow: number;
  /** 1 is solid; anything lower lets the deeper layer show through. */
  opacity: number;
  /** A tap on this mesh selects its muscle. */
  pickable: boolean;
}

/** Same highlight colours as the 2D diagram (MusclePath). */
const HIGHLIGHT_COLORS: Record<MuscleHighlight['type'], string> = {
  fatigue: '#EF4444',
  recovered: '#22C55E',
  injury: '#F59E0B',
  focus: '#8B5CF6',
};
const DISABLED = '#6B7280';
const GHOST = '#9CA3AF';
const FLESH = '#93807C';
const BODY_COLORS: Record<string, string> = {
  'body-bones': '#CFC8B8',
  'body-ribs': '#CFC8B8',
  'body-connective': '#BEB9B0',
  'body-muscles': '#96716C',
};
const FADED = 0.07;
const FADED_SELECTED = 0.4;
/** How much of the group colour a resting muscle keeps, so a selected one stands out. */
const RESTING_TINT = 0.5;

function mix(from: string, to: string, share: number): string {
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  const out = [1, 3, 5].map((at) =>
    Math.round(channel(from, at) + (channel(to, at) - channel(from, at)) * share)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${out.join('')}`.toUpperCase();
}

function bodyAppearance(name: string, layer: MuscleLayer): MeshAppearance {
  const deep = layer === 'deep';
  let opacity = 1;
  // On the deep layer everything that covers it turns see-through; the ribs half way.
  if (deep && (name === 'body-muscles' || name === 'body-connective')) opacity = FADED;
  if (deep && name === 'body-ribs') opacity = 0.25;
  return { color: BODY_COLORS[name] ?? FLESH, glow: 0, opacity, pickable: false };
}

export function appearanceFor(name: string, state: AppearanceState): MeshAppearance {
  const ids = idsForMeshName(name);
  const muscle = ids.length ? getMuscleById(ids[0]) : undefined;
  if (!muscle) return bodyAppearance(name, state.layer);

  const muscleLayer = muscle.layer ?? 'surface';
  const active = muscleLayer === state.layer;
  const selected = ids.some((id) => state.selected.includes(id));
  // The later highlight wins, as in the 2D diagram: a search shows over a standing mark.
  const highlight = state.highlights.filter((h) => ids.includes(h.muscleId)).pop();
  const covering = !active && state.layer === 'deep';

  if (ids.every((id) => state.disabled.includes(id))) {
    return { color: DISABLED, glow: 0, opacity: covering ? FADED : 1, pickable: false };
  }

  const groupColor = state.colorByGroup ? getMuscleGroupColor(muscle.group).toUpperCase() : GHOST;
  const marked = highlight ? HIGHLIGHT_COLORS[highlight.type] : selected ? groupColor : null;

  if (!active) {
    return {
      color: marked ?? (covering ? FLESH : GHOST),
      glow: marked ? 0.2 : 0,
      opacity: covering ? (marked ? FADED_SELECTED : FADED) : 1,
      pickable: false,
    };
  }

  const hovered = state.hovered !== null && ids.includes(state.hovered);
  return {
    color: marked ?? (hovered ? groupColor : mix(FLESH, groupColor, RESTING_TINT)),
    glow: selected ? 0.5 : highlight ? 0.35 : hovered ? 0.3 : 0,
    opacity: 1,
    pickable: true,
  };
}
