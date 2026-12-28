#!/usr/bin/env node
/**
 * Extracts compact MIT-licensed motion metadata (`id`, `name`, `muscles`,
 * `mistakes`, `frames`, `fps`) for all clip IDs mapped in
 * `src/features/exercise-3d/motionMap.ts` into
 * `src/features/exercise-3d/data/pinnedMotionManifest.json`.
 *
 * Bundling this ~18 KB metadata file allows `useExercise3D` to resolve
 * availability, muscles, and common mistakes synchronously offline with
 * zero network requests before the user explicitly taps the `3D` button.
 *
 * Usage:
 *   npm run build:3d-manifest
 *   node scripts/build-3d-motion-manifest.mjs [/path/to/catalog.json]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const catalogPath = path.resolve(
  process.argv[2] || '/tmp/talktofit-3d-exercises/data/catalog.json'
);
const motionMapPath = path.join(repoRoot, 'src/features/exercise-3d/motionMap.ts');
const outputPath = path.join(
  repoRoot,
  'src/features/exercise-3d/data/pinnedMotionManifest.json'
);

if (!fs.existsSync(catalogPath)) {
  console.error(
    `[build-3d-motion-manifest] Missing catalog.json at ${catalogPath}.\n` +
      'Clone the pinned dataset first:\n' +
      '  git clone --depth 1 https://github.com/cihataykas/talktofit-3d-exercises /tmp/talktofit-3d-exercises'
  );
  process.exit(1);
}

const rawCatalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const entries = Array.isArray(rawCatalog) ? rawCatalog : rawCatalog.exercises ?? [];
const byId = new Map(entries.map((entry) => [entry.id, entry]));

const motionMapSource = fs.readFileSync(motionMapPath, 'utf8');
const mappedIds = Array.from(
  new Set([...motionMapSource.matchAll(/:\s*'([a-z0-9-]+)'/g)].map((m) => m[1]))
).sort();

const missing = [];
const manifest = [];

for (const id of mappedIds) {
  const item = byId.get(id);
  if (!item) {
    missing.push(id);
    continue;
  }
  manifest.push({
    id: item.id,
    name: item.name,
    muscles: (item.muscles ?? []).map((m) => ({
      name: m.name,
      share: m.share,
    })),
    mistakes: (item.mistakes ?? []).map((m) => ({
      id: m.id,
      label: m.label,
      region: m.region,
    })),
    frames: item.frames,
    fps: item.fps,
  });
}

if (missing.length > 0) {
  console.error(
    `[build-3d-motion-manifest] Unknown 3D clip IDs in motionMap.ts: ${missing.join(', ')}`
  );
  process.exit(1);
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

const sizeKb = (Buffer.byteLength(JSON.stringify(manifest)) / 1024).toFixed(1);
console.log(
  `[build-3d-motion-manifest] Wrote ${manifest.length} motions (${sizeKb} KB compact) to ${path.relative(repoRoot, outputPath)}`
);
