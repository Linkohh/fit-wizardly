#!/usr/bin/env node
/**
 * Suggests candidate mappings between FitWizard's bundled WGER snapshot and a
 * pinned `talktofit-3d-exercises` catalog.json file.
 *
 * Output is printed to stdout for human review and is never written into
 * `src/features/exercise-3d/motionMap.ts` automatically.
 *
 * Usage:
 *   node scripts/suggest-3d-motion-map.mjs /path/to/talktofit-3d-exercises/data/catalog.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function normalize(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(the|a|with|on|in)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(name) {
  return new Set(
    normalize(name)
      .split(' ')
      .filter((token) => token.length > 1)
      .map((token) => (token.endsWith('s') && token.length > 4 ? token.slice(0, -1) : token))
  );
}

function jaccard(left, right) {
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const item of left) {
    if (right.has(item)) shared += 1;
  }
  return shared / (left.size + right.size - shared);
}

function findLatestWgerSnapshot() {
  const dir = path.join(repoRoot, 'public', 'exercise-data');
  const file = fs
    .readdirSync(dir)
    .find((entry) => entry.startsWith('wger-snapshot.') && entry.endsWith('.json'));
  if (!file) {
    throw new Error(`No wger-snapshot.*.json found in ${dir}`);
  }
  return path.join(dir, file);
}

const catalogArg = process.argv[2];
if (!catalogArg) {
  console.error('Usage: node scripts/suggest-3d-motion-map.mjs <path-to-3d-catalog.json>');
  process.exit(1);
}

const motionCatalog = JSON.parse(fs.readFileSync(path.resolve(catalogArg), 'utf8'));
const wgerPayload = JSON.parse(fs.readFileSync(findLatestWgerSnapshot(), 'utf8'));
const wgerRecords = Array.isArray(wgerPayload.records) ? wgerPayload.records : [];

const exactByNorm = new Map();
const tokenizedMotions = motionCatalog.map((entry) => {
  const norm = normalize(entry.name);
  exactByNorm.set(norm, entry);
  return { entry, tokens: tokenize(entry.name) };
});

const exactMatches = [];
const fuzzyMatches = [];

for (const record of wgerRecords) {
  const englishName = record.localizedContent?.en?.name || record.name;
  const norm = normalize(englishName);
  const exact = exactByNorm.get(norm);
  if (exact) {
    exactMatches.push({
      id: record.id,
      name: englishName,
      motionId: exact.id,
      motionName: exact.name,
      score: 1,
    });
    continue;
  }

  const recordTokens = tokenize(englishName);
  let best = null;
  for (const candidate of tokenizedMotions) {
    const score = jaccard(recordTokens, candidate.tokens);
    if (score >= 0.65 && (!best || score > best.score)) {
      best = { motion: candidate.entry, score };
    }
  }
  if (best) {
    fuzzyMatches.push({
      id: record.id,
      name: englishName,
      motionId: best.motion.id,
      motionName: best.motion.name,
      score: Number(best.score.toFixed(2)),
    });
  }
}

console.log(`# Exact normalized matches (${exactMatches.length})`);
for (const row of exactMatches) {
  console.log(`  '${row.id}': '${row.motionId}', // ${row.name} -> ${row.motionName}`);
}

console.log(`\n# High-overlap candidates for manual review (${fuzzyMatches.length}, score >= 0.65)`);
for (const row of fuzzyMatches.sort((a, b) => b.score - a.score).slice(0, 80)) {
  console.log(
    `  // [${row.score}] '${row.id}': '${row.motionId}', // ${row.name} -> ${row.motionName}`
  );
}
