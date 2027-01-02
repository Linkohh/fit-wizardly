import { muscles } from '../../../data/muscles';

const ABS_SEGMENTS = ['abs-upper', 'abs-middle', 'abs-lower'];

/**
 * Mesh names in the 3D model for a muscle ID. A mesh is named after its muscle,
 * except where the model has one piece for two of ours.
 */
export function meshNamesForId(id: string): string[] {
  if (id === 'rectus-abdominis') return [...ABS_SEGMENTS];
  if (id.startsWith('plantaris-')) return [id.replace('plantaris', 'soleus')];
  return [id];
}

/** Every muscle mesh the model must contain. */
export const ALL_MUSCLE_MESH_NAMES: readonly string[] = [
  ...new Set(muscles.flatMap((muscle) => meshNamesForId(muscle.id))),
];

const idsByMesh = new Map<string, string[]>(
  ALL_MUSCLE_MESH_NAMES.map((name) => {
    const ids = muscles.filter((m) => meshNamesForId(m.id).includes(name)).map((m) => m.id);
    // The muscle the mesh is named after comes first: it is the one a tap reports.
    return [name, ids.sort((a, b) => Number(b === name) - Number(a === name))];
  }),
);

/** Muscle IDs drawn by a mesh; empty for the untappable body meshes. */
export function idsForMeshName(name: string): string[] {
  return idsByMesh.get(name) ?? [];
}
