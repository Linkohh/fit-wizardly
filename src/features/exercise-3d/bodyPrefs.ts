import { useCallback, useState } from 'react';
import { z } from 'zod';
import type { Sex } from './vendor/player/asset';

const STORAGE_KEY = 'fitwizard.exercise3d.prefs.v1';

const bodyPrefsSchema = z.object({
  sex: z.enum(['female', 'male']),
});

type BodyPrefs = z.infer<typeof bodyPrefsSchema>;

const DEFAULT_PREFS: BodyPrefs = { sex: 'female' };

function readBodyPrefs(): BodyPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return DEFAULT_PREFS;
    const parsed = bodyPrefsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

function writeBodyPrefs(prefs: BodyPrefs): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage unavailable or full: keep the in-memory preference.
  }
}

export function useExercise3DBodyPref(): {
  sex: Sex;
  setSex: (sex: Sex) => void;
} {
  const [prefs, setPrefs] = useState<BodyPrefs>(readBodyPrefs);

  const setSex = useCallback((sex: Sex) => {
    const next: BodyPrefs = { sex };
    setPrefs(next);
    writeBodyPrefs(next);
  }, []);

  return { sex: prefs.sex, setSex };
}
