import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  LEGACY_EXERCISES_FILE,
  LEGACY_EXERCISES_HASH,
  WGER_SNAPSHOT_FILE,
  WGER_SNAPSHOT_HASH,
} from '../snapshotVersion';
import { CATALOG_CACHE_SNAPSHOT_VERSION } from '../catalogCache';

const ASSET_DIR = join(process.cwd(), 'public', 'exercise-data');

function hashOf(fileName: string) {
  const content = readFileSync(join(ASSET_DIR, fileName), 'utf8');
  return createHash('sha256').update(content).digest('hex').slice(0, 8);
}

describe('exercise data versioning', () => {
  it.each([
    ['wger snapshot', WGER_SNAPSHOT_FILE, WGER_SNAPSHOT_HASH, 'wger-snapshot'],
    ['legacy exercises', LEGACY_EXERCISES_FILE, LEGACY_EXERCISES_HASH, 'legacy-exercises'],
  ])('%s: the generated file name matches the content on disk', (_label, fileName, hash, base) => {
    expect(fileName).toBe(`${base}.${hash}.json`);
    // If this fails, run `npm run exercise-data:hash` and commit the result.
    expect(hashOf(fileName)).toBe(hash);
  });

  it('ships exactly one copy of each file, so no stale version is deployed', () => {
    const files = readdirSync(ASSET_DIR);

    expect(files.filter((file) => file.startsWith('wger-snapshot.'))).toEqual([WGER_SNAPSHOT_FILE]);
    expect(files.filter((file) => file.startsWith('legacy-exercises.'))).toEqual([LEGACY_EXERCISES_FILE]);
  });

  it('is stored as compact JSON', () => {
    const content = readFileSync(join(ASSET_DIR, WGER_SNAPSHOT_FILE), 'utf8');

    expect(content).not.toMatch(/\n\s{2}"/);
  });

  it('ties the device catalog cache to the snapshot, so a new snapshot invalidates it', () => {
    expect(CATALOG_CACHE_SNAPSHOT_VERSION).toBe(WGER_SNAPSHOT_HASH);
  });
});
