import { useState } from 'react';

/**
 * A value as it was when an overlay opened, held until it next opens. Used for
 * the surface choice: unfolding or rotating then leaves the same drawer, sheet
 * or dialog on screen, instead of swapping it and losing tab, scroll and player.
 */
export function useHeldWhileOpen<T>(open: boolean, liveValue: T): T {
  const [held, setHeld] = useState({ open, value: liveValue });

  if (open !== held.open) {
    setHeld({ open, value: open ? liveValue : held.value });
  }

  return open && !held.open ? liveValue : held.value;
}
