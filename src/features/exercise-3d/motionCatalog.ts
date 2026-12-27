import { z } from 'zod';
import pinnedManifestData from './data/pinnedMotionManifest.json';

export const MotionMistakeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  region: z.string().min(1),
});

export const MotionMuscleSchema = z.object({
  name: z.string().min(1),
  share: z.number().min(0).max(1),
});

export const MotionExerciseSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  muscles: z.array(MotionMuscleSchema),
  mistakes: z.array(MotionMistakeSchema),
  frames: z.number().int().positive(),
  fps: z.number().positive(),
});

export type MotionMistake = z.infer<typeof MotionMistakeSchema>;
export type MotionMuscle = z.infer<typeof MotionMuscleSchema>;
export type MotionExercise = z.infer<typeof MotionExerciseSchema>;

function extractEntries(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'exercises' in payload &&
    Array.isArray((payload as { exercises: unknown }).exercises)
  ) {
    return (payload as { exercises: unknown[] }).exercises;
  }
  return [];
}

/**
 * Validates raw `catalog.json` data. Malformed entries are dropped and
 * invalid top-level payloads produce an empty map without throwing.
 */
export function parseMotionCatalog(payload: unknown): Map<string, MotionExercise> {
  const entries = extractEntries(payload);
  const catalog = new Map<string, MotionExercise>();

  for (const item of entries) {
    const parsed = MotionExerciseSchema.safeParse(item);
    if (parsed.success) {
      catalog.set(parsed.data.id, parsed.data);
    }
  }

  return catalog;
}

const PINNED_MOTION_CATALOG: ReadonlyMap<string, MotionExercise> =
  parseMotionCatalog(pinnedManifestData);

/**
 * Synchronous offline lookup against the bundled MIT motion manifest.
 * Returns null only for experimental/custom motion IDs not yet in the manifest.
 */
export function getPinnedMotionExercise(motionId: string): MotionExercise | null {
  return PINNED_MOTION_CATALOG.get(motionId) ?? null;
}

const catalogRequests = new Map<string, Promise<Map<string, MotionExercise>>>();

export async function loadMotionCatalog(
  baseUrl: string,
  signal?: AbortSignal
): Promise<Map<string, MotionExercise>> {
  const normalizedBase = baseUrl.replace(/\/+$/, '');

  if (!signal) {
    const cached = catalogRequests.get(normalizedBase);
    if (cached) {
      return cached;
    }
  }

  const request = fetch(`${normalizedBase}/catalog.json`, {
    signal,
    headers: { Accept: 'application/json' },
  }).then(async (response) => {
    if (!response.ok) {
      throw new Error(`Failed to fetch 3D exercise catalog: HTTP ${response.status}`);
    }
    const json: unknown = await response.json();
    return parseMotionCatalog(json);
  });

  if (!signal) {
    request.catch(() => {
      catalogRequests.delete(normalizedBase);
    });
    catalogRequests.set(normalizedBase, request);
  }

  return request;
}

export function resetMotionCatalogCacheForTests(): void {
  catalogRequests.clear();
}
