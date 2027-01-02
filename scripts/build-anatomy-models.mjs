/**
 * Splits a human-muscle-rig GLB into one named mesh per FitWizard muscle.
 *
 *   gh release download v1.2.0 --repo robin38n/human-muscle-rig \
 *     -p human-muscle-rig.male.glb -p human-muscle-rig.female.glb --dir <source-dir>
 *   node scripts/build-anatomy-models.mjs <source-dir> public/models
 *
 * The source is one skinned mesh; its UVs name the structure every triangle belongs to.
 * The output has no textures, skeleton or clips, and quantized vertices.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ABS_SEGMENTS, MUSCLE_CELLS, RECTUS_CELL, TENDON_CELLS } from './anatomy/muscleCells.mjs';

const SOURCES = [
  {
    file: 'human-muscle-rig.female.glb',
    out: 'anatomy-female-v1.glb',
    sha256: '379bb168beef3d7d92a5a319f691c2b7c2d728c1cbce115a403fcd7ec4b1ccd5',
  },
  {
    file: 'human-muscle-rig.male.glb',
    out: 'anatomy-male-v1.glb',
    sha256: '153b1d1e01ecb675864fc382cf38f29dafea8d8239dea33c9a94ce5280373dff',
  },
];

const PALETTE_CELLS = 512;
const RIB_CELLS = new Set([6, 7, 8, 9]);
/** Positions are stored as int16 over [-POSITION_SCALE, POSITION_SCALE] metres. */
const POSITION_SCALE = 2;

const ARRAYS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const WIDTHS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

const meshByCell = new Map(
  Object.entries(MUSCLE_CELLS)
    .filter(([name]) => !ABS_SEGMENTS.includes(name))
    .flatMap(([name, cells]) => cells.map((cell) => [cell, name])),
);

export function readGlb(glb) {
  if (glb.readUInt32LE(0) !== 0x46546c67) throw new Error('Not a GLB file');
  const jsonLength = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
  return { json, bin: glb.subarray(28 + jsonLength) };
}

function readAccessor({ json, bin }, index) {
  const accessor = json.accessors[index];
  const view = json.bufferViews[accessor.bufferView];
  const Type = ARRAYS[accessor.componentType];
  const width = WIDTHS[accessor.type];
  const size = width * Type.BYTES_PER_ELEMENT;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const stride = view.byteStride ?? size;
  const bytes = new Uint8Array(accessor.count * size);
  for (let i = 0; i < accessor.count; i += 1) {
    bytes.set(bin.subarray(start + i * stride, start + i * stride + size), i * size);
  }
  return new Type(bytes.buffer);
}

function meshNameFor(layer, cell) {
  if (layer === 'connective') return 'body-connective';
  if (layer === 'shell') return 'body-bones';
  if (layer === 'bones') return RIB_CELLS.has(cell) ? 'body-ribs' : 'body-bones';
  // Right and left cells are an even/odd pair.
  const tendonOf = TENDON_CELLS[cell - (cell % 2)];
  return meshByCell.get(tendonOf ? tendonOf + (cell % 2) : cell) ?? 'body-muscles';
}

/** Triangles of every source primitive, each with its three vertices and its cell. */
function readTriangles(source) {
  const triangles = [];
  for (const primitive of source.json.meshes[0].primitives) {
    const layer = source.json.materials[primitive.material].name;
    const position = readAccessor(source, primitive.attributes.POSITION);
    const normal = readAccessor(source, primitive.attributes.NORMAL);
    const uv = readAccessor(source, primitive.attributes.TEXCOORD_0);
    const indices = readAccessor(source, primitive.indices);
    for (let t = 0; t < indices.length; t += 3) {
      const corners = [indices[t], indices[t + 1], indices[t + 2]];
      const cells = corners.map((v) => Math.floor(uv[v * 2] * PALETTE_CELLS));
      if (cells[0] !== cells[1] || cells[1] !== cells[2]) {
        throw new Error(`A triangle belongs to two structures (cells ${cells.join(', ')})`);
      }
      triangles.push({
        layer,
        cell: cells[0],
        corners: corners.map((v) => ({
          key: `${layer}:${v}`,
          position: position.subarray(v * 3, v * 3 + 3),
          normal: normal.subarray(v * 3, v * 3 + 3),
        })),
      });
    }
  }
  return triangles;
}

const centreY = (triangle) => triangle.corners.reduce((sum, c) => sum + c.position[1], 0) / 3;

function groupByMesh(triangles) {
  const isRectus = (t) => t.layer === 'muscles' && (t.cell === RECTUS_CELL || t.cell === RECTUS_CELL + 1);
  let bottom = Infinity;
  let top = -Infinity;
  for (const triangle of triangles.filter(isRectus)) {
    bottom = Math.min(bottom, centreY(triangle));
    top = Math.max(top, centreY(triangle));
  }

  const groups = new Map();
  for (const triangle of triangles) {
    let name = meshNameFor(triangle.layer, triangle.cell);
    if (isRectus(triangle)) {
      const share = top > bottom ? (centreY(triangle) - bottom) / (top - bottom) : 0;
      name = ABS_SEGMENTS[Math.min(ABS_SEGMENTS.length - 1, Math.floor(share * ABS_SEGMENTS.length))];
    }
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(triangle);
  }
  return groups;
}

function writeGlb(json, chunks) {
  const text = Buffer.from(JSON.stringify(json));
  const jsonChunk = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const bin = Buffer.concat(chunks);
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

export function convertGlb(input) {
  const source = readGlb(input);
  const triangles = readTriangles(source);
  let floor = Infinity;
  for (const t of triangles) for (const c of t.corners) floor = Math.min(floor, c.position[1]);

  const json = {
    asset: {
      version: '2.0',
      generator: 'fit-wizardly build-anatomy-models',
      copyright: source.json.asset.copyright,
      extras: { ...source.json.asset.extras, modified: true },
    },
    extensionsUsed: ['KHR_mesh_quantization'],
    extensionsRequired: ['KHR_mesh_quantization'],
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
  };
  const chunks = [];
  let byteLength = 0;

  function addView(array, target, byteStride) {
    const data = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const padding = (4 - (data.length % 4)) % 4;
    json.bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: data.length, target, byteStride });
    chunks.push(data, Buffer.alloc(padding));
    byteLength += data.length + padding;
    return json.bufferViews.length - 1;
  }

  const groups = groupByMesh(triangles);
  for (const name of [...groups.keys()].sort()) {
    const vertices = new Map();
    const indexList = [];
    for (const triangle of groups.get(name)) {
      for (const corner of triangle.corners) {
        if (!vertices.has(corner.key)) vertices.set(corner.key, { index: vertices.size, corner });
        indexList.push(vertices.get(corner.key).index);
      }
    }

    // int16 and int8 triples, padded to four-byte strides.
    const position = new Int16Array(vertices.size * 4);
    const normal = new Int8Array(vertices.size * 4);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const { index, corner } of vertices.values()) {
      for (let axis = 0; axis < 3; axis += 1) {
        const value = corner.position[axis] - (axis === 1 ? floor : 0);
        const quantized = Math.max(-32767, Math.min(32767, Math.round((value / POSITION_SCALE) * 32767)));
        position[index * 4 + axis] = quantized;
        normal[index * 4 + axis] = Math.round(Math.max(-1, Math.min(1, corner.normal[axis])) * 127);
        min[axis] = Math.min(min[axis], quantized);
        max[axis] = Math.max(max[axis], quantized);
      }
    }
    const wide = vertices.size > 65535;
    const indices = wide ? new Uint32Array(indexList) : new Uint16Array(indexList);

    const first = json.accessors.length;
    json.accessors.push(
      { bufferView: addView(position, 34962, 8), componentType: 5122, normalized: true, count: vertices.size, type: 'VEC3', min, max },
      { bufferView: addView(normal, 34962, 4), componentType: 5120, normalized: true, count: vertices.size, type: 'VEC3' },
      { bufferView: addView(indices, 34963), componentType: wide ? 5125 : 5123, count: indexList.length, type: 'SCALAR' },
    );
    json.meshes.push({ primitives: [{ attributes: { POSITION: first, NORMAL: first + 1 }, indices: first + 2 }] });
    json.scenes[0].nodes.push(json.nodes.length);
    json.nodes.push({ name, mesh: json.meshes.length - 1, scale: [POSITION_SCALE, POSITION_SCALE, POSITION_SCALE] });
  }

  json.buffers.push({ byteLength });
  return writeGlb(json, chunks);
}

function main([sourceDir, outDir]) {
  if (!sourceDir || !outDir) throw new Error('Usage: node scripts/build-anatomy-models.mjs <source-dir> <out-dir>');
  mkdirSync(outDir, { recursive: true });
  for (const { file, out, sha256 } of SOURCES) {
    const input = readFileSync(path.join(sourceDir, file));
    const actual = createHash('sha256').update(input).digest('hex');
    if (actual !== sha256) throw new Error(`${file}: unexpected SHA-256 ${actual}`);
    const output = convertGlb(input);
    writeFileSync(path.join(outDir, out), output);
    console.log(`${out}: ${(output.length / 1048576).toFixed(2)} MB, ${readGlb(output).json.nodes.length} meshes`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
