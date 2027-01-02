import { useCallback, useState } from 'react';
import { z } from 'zod';

const STORAGE_KEY = 'fitwizard.anatomy3d.prefs.v1';

const prefsSchema = z.object({
  /** Buttons on the map. Off leaves only the options button. */
  showButtons: z.boolean().default(true),
  /** One finger or the mouse turns the body. */
  dragToTurn: z.boolean(),
  /** Show left and right turn buttons. */
  turnButtons: z.boolean(),
  /** The how-to-move hint has done its job. */
  hintSeen: z.boolean(),
});

export type MapPrefs = z.infer<typeof prefsSchema>;

const DEFAULT_PREFS: MapPrefs = { showButtons: true, dragToTurn: true, turnButtons: false, hintSeen: false };

function readPrefs(): MapPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return DEFAULT_PREFS;
    const parsed = prefsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

/** How this person likes to move the 3D body; kept only on this device. */
export function useMapPrefs(): [MapPrefs, (patch: Partial<MapPrefs>) => void] {
  const [prefs, setPrefs] = useState<MapPrefs>(readPrefs);

  const update = useCallback((patch: Partial<MapPrefs>) => {
    setPrefs((previous) => {
      const next = { ...previous, ...patch };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage unavailable or full: keep the in-memory choice.
      }
      return next;
    });
  }, []);

  return [prefs, update];
}
