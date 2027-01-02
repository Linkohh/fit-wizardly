import { describe, expect, it } from 'vitest';
import { muscles } from '../../../data/muscles';
import { ALL_MUSCLE_MESH_NAMES, idsForMeshName, meshNamesForId } from './meshMap';

describe('meshMap', () => {
  it('gives every muscle at least one mesh, 80 in total', () => {
    for (const muscle of muscles) expect(meshNamesForId(muscle.id).length).toBeGreaterThan(0);
    expect(ALL_MUSCLE_MESH_NAMES).toHaveLength(80);
  });

  it('shares meshes for the two muscles the model does not separate', () => {
    expect(meshNamesForId('rectus-abdominis')).toEqual(['abs-upper', 'abs-middle', 'abs-lower']);
    expect(meshNamesForId('plantaris-left')).toEqual(['soleus-left']);
    expect(idsForMeshName('soleus-left')).toEqual(['soleus-left', 'plantaris-left']);
    expect(idsForMeshName('abs-upper')).toEqual(['abs-upper', 'rectus-abdominis']);
    expect(idsForMeshName('body-bones')).toEqual([]);
  });
});
