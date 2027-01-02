import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { crawlRuntimeImports, listApiFunctions } from '../../src/test/apiFunctions';

/**
 * Why this exists: package.json says "type": "module", so Vercel runs the functions as
 * Node ES modules. Node refuses a relative import without a file extension, so a function
 * that imports './_lib/guard' crashes on load ("Application exited with code 1") while
 * Vite and Vitest, which are lenient, keep passing. This crawls everything a function loads
 * at runtime and fails on anything Node cannot resolve there.
 */

const root = process.cwd();
const functions = listApiFunctions(root);

describe('API functions only import what Node can load', () => {
  it('finds the functions it is supposed to guard', () => {
    expect(functions.map((file) => path.relative(root, file))).toEqual([
      'api/exercise-3d.ts',
      'api/exercise-demo.ts',
      'api/exercise-search-ninjas.ts',
      'api/motivation-quote.ts',
      'api/proxy-wger.ts',
    ]);
  });

  it.each(functions.map((file) => [path.relative(root, file), file]))(
    '%s: no extensionless, aliased or Vite-only imports anywhere in its import chain',
    (_name, file) => {
      const { files, problems } = crawlRuntimeImports(file, root);

      expect(files.length).toBeGreaterThan(1); // the crawl really followed the imports
      expect(problems).toEqual([]);
    }
  );
});
