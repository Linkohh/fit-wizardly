#!/usr/bin/env node
/**
 * Builds the static bundle for the 3D asset host: the files that every clip in
 * `fullMotionCatalog.json` loads, from the pinned upstream commit.
 *
 * Usage:
 *   npm run export:3d-assets [-- /path/to/talktofit-3d-exercises]
 *
 * Deploy the whole `dist-3d-assets/` folder; `_headers` sits at its root
 * (Cloudflare Pages format).
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PINNED_COMMIT = 'f28f0b3bc43bdb826dd366a48aceba1b00261d20';
const VERSION = 'v2-f28f0b3';
const SEXES = ['female', 'male'];

const HEADERS = `/${VERSION}/*
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=31536000, immutable
  X-Content-Type-Options: nosniff
`;

export function assertPinnedCommit(commit) {
  if (commit !== PINNED_COMMIT) {
    throw new Error(`Source is at ${commit}, but the app is pinned to ${PINNED_COMMIT}.`);
  }
}

function clipHeader(bytes, name) {
  if (bytes.length < 16 || bytes.toString('ascii', 0, 4) !== 'TTF1') {
    throw new Error(`${name} is not a TTF1 clip`);
  }
  return JSON.parse(bytes.toString('utf8', 8, bytes.readUInt32LE(4)));
}

/** Every movement the app can show: the full list behind the browse screen. */
export async function listMotionIds(repoRoot) {
  const file = path.join(repoRoot, 'src/features/exercise-3d/data/fullMotionCatalog.json');
  return JSON.parse(await readFile(file, 'utf8')).map((motion) => motion.id);
}

export async function exportAssets({ dataDir, outDir, motionIds, license }) {
  const bundle = path.join(outDir, VERSION);
  await rm(outDir, { recursive: true, force: true });

  const files = {};
  let bytesTotal = 0;
  async function copy(relative) {
    if (files[relative]) return;
    const bytes = await readFile(path.join(dataDir, relative));
    await mkdir(path.dirname(path.join(bundle, relative)), { recursive: true });
    await writeFile(path.join(bundle, relative), bytes);
    files[relative] = createHash('sha256').update(bytes).digest('hex');
    bytesTotal += bytes.length;
  }

  // The same names `ExercisePlayer.load` requests.
  const shared = new Set();
  for (const id of [...new Set(motionIds)].sort()) {
    for (const sex of SEXES) {
      const relative = `clips/${id}-${sex}.bin`;
      await copy(relative);
      const header = clipHeader(await readFile(path.join(dataDir, relative)), relative);
      shared.add(`rigs/${header.rig}`);
      const equipment = [
        header.prop,
        header.stationary,
        ...(header.pieces ?? []).map(([name]) => name),
        ...(header.rigid ?? []),
      ];
      equipment.filter(Boolean).forEach((name) => shared.add(`equipment/${name}`));
    }
  }
  for (const name of [...shared].sort()) {
    await copy(`${name}.json`);
    await copy(`${name}.bin`);
  }
  for (const sex of SEXES) await copy(`skins/${sex}.jpg`);

  await writeFile(
    path.join(bundle, 'manifest.json'),
    `${JSON.stringify({ commit: PINNED_COMMIT, files }, null, 2)}\n`
  );
  await writeFile(path.join(bundle, 'LICENSE.txt'), license);
  await writeFile(path.join(outDir, '_headers'), HEADERS);
  return { files: Object.keys(files).length, bytes: bytesTotal };
}

async function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const source = path.resolve(process.argv[2] || '/tmp/talktofit-3d-exercises');
  assertPinnedCommit(execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim());

  const motionIds = await listMotionIds(repoRoot);
  const license = await readFile(path.join(repoRoot, 'src/features/exercise-3d/vendor/LICENSE.md'), 'utf8');

  const stats = await exportAssets({
    dataDir: path.join(source, 'data'),
    outDir: path.join(repoRoot, 'dist-3d-assets'),
    motionIds,
    license,
  });
  console.log(`[export-3d-assets] ${stats.files} files, ${(stats.bytes / 1048576).toFixed(1)} MB in dist-3d-assets/`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`[export-3d-assets] ${error.message}`);
    process.exit(1);
  });
}
