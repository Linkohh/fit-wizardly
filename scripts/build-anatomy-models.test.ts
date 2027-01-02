import { describe, expect, it } from 'vitest';
import { ALL_MUSCLE_MESH_NAMES } from '../src/features/mcl/components/MuscleSelector/canvas3d/meshMap';
import { MUSCLE_CELLS } from './anatomy/muscleCells.mjs';
import { convertGlb, readGlb } from './build-anatomy-models.mjs';

/** One 'muscles' primitive holding the given triangles, each tagged with three cells. */
function sourceGlb(triangles: { cells: number[]; y: number }[], material = 'muscles'): Buffer {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  for (const { cells, y } of triangles) {
    [
      [0, y, 0.1],
      [0.1, y, 0.1],
      [0, y + 0.01, 0.1],
    ].forEach((point, index) => {
      position.push(...point);
      normal.push(0, 0, 1);
      uv.push((cells[index] + 0.5) / 512, 0.5);
    });
  }
  const parts = [
    Buffer.from(new Float32Array(position).buffer),
    Buffer.from(new Float32Array(normal).buffer),
    Buffer.from(new Float32Array(uv).buffer),
    Buffer.from(new Uint32Array(triangles.length * 3).map((_, i) => i).buffer),
  ];
  let byteOffset = 0;
  const bufferViews = parts.map((part) => {
    const view = { buffer: 0, byteOffset, byteLength: part.length };
    byteOffset += part.length;
    return view;
  });
  const count = triangles.length * 3;
  const json = {
    asset: { version: '2.0', copyright: '© someone', extras: { attribution: 'credit' } },
    buffers: [{ byteLength: byteOffset }],
    bufferViews,
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: 'VEC3' },
      { bufferView: 1, componentType: 5126, count, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count, type: 'VEC2' },
      { bufferView: 3, componentType: 5125, count, type: 'SCALAR' },
    ],
    materials: [{ name: material }],
    meshes: [
      { primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] },
    ],
    images: [{ mimeType: 'image/png', bufferView: 0 }],
    skins: [{}],
    animations: [{}],
  };
  const text = Buffer.from(JSON.stringify(json));
  const jsonChunk = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const bin = Buffer.concat(parts);
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + jsonChunk.length + bin.length, 8);
  header.writeUInt32LE(jsonChunk.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(bin.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jsonChunk, binHeader, bin]);
}

const names = (glb: Buffer) => readGlb(glb).json.nodes.map((node: { name: string }) => node.name).sort();

describe('build-anatomy-models', () => {
  it('names one node per muscle and keeps the credit, without textures, skins or clips', () => {
    const out = convertGlb(sourceGlb([
      { cells: [142, 142, 142], y: 1 },
      { cells: [143, 143, 143], y: 1 },
    ]));
    const { json } = readGlb(out);
    expect(names(out)).toEqual(['pectoralis-major-left', 'pectoralis-major-right']);
    expect(json.images).toBeUndefined();
    expect(json.skins).toBeUndefined();
    expect(json.animations).toBeUndefined();
    expect(json.extensionsRequired).toEqual(['KHR_mesh_quantization']);
    expect(json.asset.copyright).toBe('© someone');
    expect(json.asset.extras).toMatchObject({ attribution: 'credit', modified: true });
  });

  it('cuts the rectus into three by height and sorts the rest into body meshes', () => {
    const out = convertGlb(sourceGlb([
      { cells: [128, 128, 128], y: 0 },
      { cells: [129, 129, 129], y: 0.5 },
      { cells: [128, 128, 128], y: 1 },
      { cells: [400, 400, 400], y: 0.2 },
    ]));
    expect(names(out)).toEqual(['abs-lower', 'abs-middle', 'abs-upper', 'body-muscles']);
  });

  it("gives a muscle its own tendon, on the same side", () => {
    const out = convertGlb(sourceGlb([{ cells: [350, 350, 350], y: 0 }, { cells: [351, 351, 351], y: 1 }]));
    expect(names(out)).toEqual(['gluteus-maximus-left', 'gluteus-maximus-right']);
  });

  it('keeps the ribs apart from the other bones', () => {
    const out = convertGlb(sourceGlb([{ cells: [6, 6, 6], y: 0 }, { cells: [26, 26, 26], y: 1 }], 'bones'));
    expect(names(out)).toEqual(['body-bones', 'body-ribs']);
  });

  it('refuses a triangle that belongs to two structures', () => {
    expect(() => convertGlb(sourceGlb([{ cells: [142, 142, 143], y: 0 }]))).toThrow(/two structures/);
  });

  it('writes exactly the muscle meshes the app looks for', () => {
    expect(Object.keys(MUSCLE_CELLS).sort()).toEqual([...ALL_MUSCLE_MESH_NAMES].sort());
  });

  it('never gives two meshes the same model cell', () => {
    const cells = Object.entries(MUSCLE_CELLS)
      .filter(([name]) => !name.startsWith('abs-'))
      .flatMap(([, list]) => list as number[]);
    expect(new Set(cells).size).toBe(cells.length);
  });
});
