export interface GesturePoint {
  clientX: number;
  clientY: number;
}

export interface GesturePointer extends GesturePoint {
  pointerId: number;
  pointerType: string;
  button: number;
}

interface GestureOptions {
  /** Touch hold-to-preview, as on the 2D diagram. */
  preview: boolean;
  longPressMs: number;
  onTap: (point: GesturePoint) => void;
  /** A point while a finger previews, then null when it lifts. */
  onPreview: (point: GesturePoint | null) => void;
}

const MOVE_TOLERANCE = 10;

/**
 * Tells a tap from a drag (which rotates the body) and from a hold (which previews
 * a muscle's name). Only a single, still press ever selects.
 */
export function createGestureTracker({ preview, longPressMs, onTap, onPreview }: GestureOptions) {
  const pressed = new Set<number>();
  let gesture: {
    id: number;
    start: GesturePoint;
    phase: 'waiting' | 'dragging' | 'previewing';
    timer: ReturnType<typeof setTimeout> | undefined;
  } | null = null;

  const point = ({ clientX, clientY }: GesturePoint): GesturePoint => ({ clientX, clientY });
  const moved = (from: GesturePoint, to: GesturePoint) =>
    Math.hypot(to.clientX - from.clientX, to.clientY - from.clientY) > MOVE_TOLERANCE;

  function stop() {
    if (!gesture) return;
    clearTimeout(gesture.timer);
    if (gesture.phase === 'previewing') onPreview(null);
    gesture = null;
  }

  return {
    down(event: GesturePointer) {
      pressed.add(event.pointerId);
      if (pressed.size > 1 || event.button !== 0) {
        stop();
        return;
      }
      const start = point(event);
      const next: NonNullable<typeof gesture> = { id: event.pointerId, start, phase: 'waiting', timer: undefined };
      gesture = next;
      if (preview && event.pointerType === 'touch') {
        next.timer = setTimeout(() => {
          next.phase = 'previewing';
          onPreview(start);
        }, longPressMs);
      }
    },
    move(event: GesturePointer) {
      if (!gesture || gesture.id !== event.pointerId) return;
      if (gesture.phase === 'previewing') onPreview(point(event));
      else if (gesture.phase === 'waiting' && moved(gesture.start, event)) {
        clearTimeout(gesture.timer);
        gesture.phase = 'dragging';
      }
    },
    up(event: GesturePointer) {
      pressed.delete(event.pointerId);
      if (!gesture || gesture.id !== event.pointerId) return;
      const tapped = gesture.phase === 'waiting' && !moved(gesture.start, event);
      stop();
      if (tapped) onTap(point(event));
    },
    cancel(event: Pick<GesturePointer, 'pointerId'>) {
      pressed.delete(event.pointerId);
      if (gesture?.id === event.pointerId) stop();
    },
    previewing: () => gesture?.phase === 'previewing',
    dispose() {
      pressed.clear();
      stop();
    },
  };
}
