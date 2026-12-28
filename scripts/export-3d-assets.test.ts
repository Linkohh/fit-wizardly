import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { assertPinnedCommit, exportAssets, listMotionIds, PINNED_COMMIT } from './export-3d-assets.mjs';

function clip(header: object) {
  const json = Buffer.from(JSON.stringify(header));
  const start = Math.ceil((8 + json.length) / 16) * 16;
  const bytes = Buffer.alloc(start + 16, 0x20);
  bytes.write('TTF1', 0, 'ascii');
  bytes.writeUInt32LE(start, 4);
  json.copy(bytes, 8);
  return bytes;
}

describe('export-3d-assets', () => {
  let root: string;
  let dataDir: string;
  let outDir: string;

  async function put(file: string, content: string | Buffer) {
    await mkdir(path.dirname(path.join(dataDir, file)), { recursive: true });
    await writeFile(path.join(dataDir, file), content);
  }

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'export3d-'));
    dataDir = path.join(root, 'data');
    outDir = path.join(root, 'out');
    for (const sex of ['female', 'male']) {
      await put(`clips/bench-${sex}.bin`, clip({
        rig: `body-${sex}`, prop: 'bar', stationary: 'bench', pieces: [['rack', 0]], rigid: ['lever'],
      }));
      await put(`clips/unmapped-${sex}.bin`, clip({ rig: 'other' }));
      await put(`skins/${sex}.jpg`, 'jpg');
      await put(`rigs/body-${sex}.json`, '{}');
      await put(`rigs/body-${sex}.bin`, 'rig');
    }
    for (const name of ['bar', 'bench', 'rack', 'lever', 'unused']) {
      await put(`equipment/${name}.json`, '{}');
      await put(`equipment/${name}.bin`, name);
    }
  });

  afterEach(() => rm(root, { recursive: true, force: true }));

  const run = () => exportAssets({ dataDir, outDir, motionIds: ['bench'], license: 'MIT text' });

  it('exports every movement the browse screen lists', async () => {
    expect(new Set(await listMotionIds(process.cwd())).size).toBe(680);
  });

  it('copies only the files the mapped clips load', async () => {
    await run();
    const bundle = path.join(outDir, 'v2-f28f0b3');
    expect((await readdir(path.join(bundle, 'clips'))).sort()).toEqual(['bench-female.bin', 'bench-male.bin']);
    expect((await readdir(path.join(bundle, 'equipment'))).sort()).toEqual(
      ['bar', 'bench', 'lever', 'rack'].flatMap((name) => [`${name}.bin`, `${name}.json`])
    );
    expect(await readdir(path.join(bundle, 'rigs'))).toHaveLength(4);
    expect(await readFile(path.join(bundle, 'LICENSE.txt'), 'utf8')).toBe('MIT text');
  });

  it('writes CORS and immutable cache headers at the site root', async () => {
    await run();
    const headers = await readFile(path.join(outDir, '_headers'), 'utf8');
    expect(headers).toContain('/v2-f28f0b3/*');
    expect(headers).toContain('Access-Control-Allow-Origin: *');
    expect(headers).toContain('Cache-Control: public, max-age=31536000, immutable');
  });

  it('records a checksum for every copied file', async () => {
    await run();
    const manifest = JSON.parse(await readFile(path.join(outDir, 'v2-f28f0b3/manifest.json'), 'utf8'));
    expect(manifest.commit).toBe(PINNED_COMMIT);
    expect(manifest.files['equipment/bar.bin']).toMatch(/^[a-f0-9]{64}$/);
    expect(Object.keys(manifest.files)).toHaveLength(16);
  });

  it('fails when a mapped clip is missing', async () => {
    await expect(
      exportAssets({ dataDir, outDir, motionIds: ['nope'], license: '' })
    ).rejects.toThrow(/nope/);
  });

  it('refuses data from any other upstream commit', () => {
    expect(() => assertPinnedCommit(PINNED_COMMIT)).not.toThrow();
    expect(() => assertPinnedCommit('af19398b6309c9985e064c4cedbbab2cdc6414cc')).toThrow(/pinned/);
  });
});
