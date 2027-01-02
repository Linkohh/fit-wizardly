import type { MuscleHighlight } from '@/features/mcl/types';
import type { Constraint } from '@/types/fitness';

const bothSides = (...names: string[]) => names.flatMap((name) => [`${name}-left`, `${name}-right`]);

/** The muscles that move each joint a person can report a limitation for. */
const LIMITATION_MUSCLES: Partial<Record<Constraint, readonly string[]>> = {
  shoulder_injury: bothSides(
    'anterior-deltoid',
    'lateral-deltoid',
    'posterior-deltoid',
    'supraspinatus',
    'infraspinatus',
    'teres-minor',
    'subscapularis',
  ),
  knee_injury: bothSides(
    'rectus-femoris',
    'vastus-lateralis',
    'vastus-medialis',
    'vastus-intermedius',
    'biceps-femoris',
    'semitendinosus',
    'semimembranosus',
  ),
  back_injury: ['erector-spinae'],
  wrist_injury: bothSides('forearm-flexors', 'forearm-extensors'),
  neck_injury: ['trapezius-upper', ...bothSides('sternocleidomastoid')],
};

/** Whether a limitation concerns a part of the body; the rest are about kinds of movement. */
export const isBodyLimitation = (constraint: Constraint) => constraint in LIMITATION_MUSCLES;

/** Amber marks for the muscle map, around each limited joint. */
export function limitationHighlights(constraints: readonly Constraint[], label: string): MuscleHighlight[] {
  const ids = new Set(constraints.flatMap((constraint) => LIMITATION_MUSCLES[constraint] ?? []));
  // Below half intensity the 2D diagram tints without a glow: a caution, not a selection.
  return [...ids].map((muscleId) => ({ muscleId, type: 'injury', intensity: 40, label }));
}
