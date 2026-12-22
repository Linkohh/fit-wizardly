import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { syncWgerSnapshot } from './sync-wger-snapshot.mjs';

const ENDPOINT = 'https://wger.de/api/v2/exerciseinfo/';
const REPORT = await readFile('docs/exercise-library-wger.md', 'utf8');

function page(offset = 0) {
  const results = Array.from({ length: 100 }, (_, index) => ({
    id: offset + index + 1,
    translations: [{ language: 2, name: 'Squat', description: '' }],
    images: index ? [] : [{ image: 'https://wger.de/image.jpg' }],
  }));
  return {
    count: 200,
    next: offset === 0 ? `${ENDPOINT}?limit=100&offset=100` : null,
    results,
  };
}

describe('wger snapshot refresh', () => {
  let rootDir: string;
  let reportPath: string;
  let assetDir: string;
  const fetchPage = vi.fn<typeof fetch>();

  beforeEach(async () => {
    vi.stubGlobal('fetch', fetchPage.mockReset());
    rootDir = await mkdtemp(path.join(tmpdir(), 'wger-snapshot-test-'));
    reportPath = path.join(rootDir, 'docs/exercise-library-wger.md');
    assetDir = path.join(rootDir, 'public/exercise-data');
    await mkdir(path.dirname(reportPath));
    await mkdir(assetDir, { recursive: true });
    await writeFile(reportPath, REPORT);
    await writeFile(path.join(assetDir, 'wger-snapshot.previous.json'), 'previous');
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await rm(rootDir, { recursive: true, force: true });
  });

  async function expectUnchanged(report = REPORT) {
    expect(await readdir(assetDir)).toEqual(['wger-snapshot.previous.json']);
    expect(await readFile(reportPath, 'utf8')).toBe(report);
  }

  it('publishes a complete catalog and updates only the report metadata', async () => {
    fetchPage
      .mockResolvedValueOnce(Response.json(page()))
      .mockResolvedValueOnce(Response.json(page(100)));
    const { snapshotFileName } = await syncWgerSnapshot(rootDir);
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage).toHaveBeenLastCalledWith(
      `${ENDPOINT}?limit=100&offset=100`,
      expect.objectContaining({
        redirect: 'error',
        signal: expect.any(AbortSignal),
      })
    );
    const snapshot = JSON.parse(await readFile(path.join(assetDir, snapshotFileName), 'utf8'));
    expect(snapshot.records).toHaveLength(200);
    expect(await readFile(reportPath, 'utf8')).toBe(
      REPORT.replace(/^Last generated: .+$/m, `Last generated: ${snapshot.generatedAt}`)
        .replace(/Normalized record count: \d+/, 'Normalized record count: 200')
        .replace(/Records with at least one image: \d+/, 'Records with at least one image: 2')
        .replace(/Records without an image: \d+/, 'Records without an image: 198')
    );
  });

  it.each([
    ['too small', { count: 100, next: null }],
    ['too large', { count: 3001 }],
    ['incomplete', { next: null }],
    ['wrong host', { next: 'https://example.org/api/v2/exerciseinfo/?offset=100' }],
    ['wrong path', { next: 'https://wger.de/api/v2/other/?offset=100' }],
    ['wrong offset', { next: '?offset=50' }],
  ])('stops after the first page if the response is %s', async (_, changes) => {
    fetchPage.mockResolvedValueOnce(Response.json({ ...page(), ...changes }));
    await expect(syncWgerSnapshot(rootDir)).rejects.toThrow(/wger/);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    await expectUnchanged();
  });

  it.each([
    ['changed counts', { count: 201 }],
    ['duplicate IDs', { results: page().results }],
    ['missing names', { results: page(100).results.map(({ id }) => ({ id })) }],
  ])('rejects %s on a later page before publishing', async (_, changes) => {
    fetchPage
      .mockResolvedValueOnce(Response.json(page()))
      .mockResolvedValueOnce(Response.json({ ...page(100), ...changes }));
    await expect(syncWgerSnapshot(rootDir)).rejects.toThrow(/wger/);
    await expectUnchanged();
  });

  it('keeps the last good snapshot after a timeout', async () => {
    fetchPage.mockRejectedValueOnce(new DOMException('Timed out', 'TimeoutError'));
    await expect(syncWgerSnapshot(rootDir)).rejects.toThrow('Timed out');
    await expectUnchanged();
  });

  it('stops before publication if a team member changed the report template', async () => {
    await writeFile(reportPath, 'Only handwritten documentation');
    fetchPage
      .mockResolvedValueOnce(Response.json(page()))
      .mockResolvedValueOnce(Response.json(page(100)));
    await expect(syncWgerSnapshot(rootDir)).rejects.toThrow(/report field/);
    await expectUnchanged('Only handwritten documentation');
  });
});
