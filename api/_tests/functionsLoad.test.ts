import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { afterAll, describe, expect, it } from 'vitest';
import { crawlRuntimeImports, listApiFunctions } from '../../src/test/apiFunctions';

/**
 * Loads each function the way production does. Vercel compiles every .ts file to .js and
 * then runs the result as a Node ES module ("type": "module"), with no Vite in between. A
 * function that cannot be loaded crashes there with "Application exited with code 1"
 * (FUNCTION_INVOCATION_FAILED), which no mocked unit test can show.
 *
 * So: compile the function and everything it imports, with the TypeScript compiler, into a
 * scratch folder, then import the result in a fresh Node process. (Node's own type
 * stripping cannot be used: it does not map "./x.js" to "x.ts" the way the compile step does.)
 */

const root = process.cwd();
// Inside node_modules so that any package a function imports still resolves; git ignores it.
const cacheDir = path.join(root, 'node_modules', '.cache');
mkdirSync(cacheDir, { recursive: true });
const scratch = mkdtempSync(path.join(cacheDir, 'api-load-'));
writeFileSync(path.join(scratch, 'package.json'), JSON.stringify({ type: 'module' }));

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

function compileChain(entry: string): string {
  const { files } = crawlRuntimeImports(entry, root);
  for (const file of files) {
    const output = ts.transpileModule(readFileSync(file, 'utf8'), {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const target = path.join(scratch, path.relative(root, file).replace(/\.tsx?$/, '.js'));
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, output);
  }
  return path.join(scratch, path.relative(root, entry).replace(/\.tsx?$/, '.js'));
}

function loadInFreshNode(compiledEntry: string) {
  const script = `
    import(${JSON.stringify(pathToFileURL(compiledEntry).href)})
      .then((mod) => {
        if (typeof mod.default !== 'function') {
          console.error('default export is not a function');
          process.exit(2);
        }
      })
      .catch((error) => {
        console.error(error && error.code ? error.code + ': ' + error.message : String(error));
        process.exit(1);
      });
  `;
  return spawnSync(process.execPath, ['--no-warnings', '--input-type=module', '-e', script], {
    cwd: root,
    encoding: 'utf8',
    timeout: 30_000,
  });
}

describe('API functions load as compiled Node ES modules', () => {
  it.each(listApiFunctions(root).map((file) => [path.relative(root, file), file]))(
    '%s',
    (_name, file) => {
      const result = loadInFreshNode(compileChain(file));

      expect({ status: result.status, stderr: result.stderr.trim() }).toEqual({ status: 0, stderr: '' });
    }
  );
});
