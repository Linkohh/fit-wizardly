import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/**
 * Helpers for the tests that guard the Vercel functions in api/ against failures that only
 * happen once deployed (see api/functionsImports.test.ts and api/functionsLoad.test.ts).
 */

/** Every Vercel function in api/: each .ts file outside api/_* that is not a test. */
export function listApiFunctions(root: string): string[] {
  const found: string[] = [];

  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('_')) continue; // api/_lib is shared code, not a route
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ts') && !/\.test\.ts$/.test(entry.name)) found.push(full);
    }
  };

  walk(path.join(root, 'api'));
  return found.sort();
}

/** Source with comments removed, so prose that mentions an import cannot trip the scan. */
export function stripComments(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

export interface ImportProblem {
  file: string;
  specifier: string;
  reason: string;
}

function resolveSource(from: string, specifier: string): string | null {
  const base = path.resolve(path.dirname(from), specifier.replace(/\.js$/, ''));
  for (const candidate of [`${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/**
 * Follows everything a function imports at runtime (type-only imports are erased before
 * Node sees them) and reports what Node's ES module loader could not resolve there.
 * `files` is every source file in the chain, as absolute paths, entry first.
 */
export function crawlRuntimeImports(entry: string, root: string): { files: string[]; problems: ImportProblem[] } {
  const files: string[] = [];
  const problems: ImportProblem[] = [];
  const seen = new Set<string>();

  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    files.push(file);
    const rel = path.relative(root, file);
    const source = stripComments(readFileSync(file, 'utf8'));

    if (/\bimport\.meta\.env\b/.test(source)) {
      problems.push({ file: rel, specifier: 'import.meta.env', reason: 'is undefined in Node' });
    }

    const importPattern =
      /^\s*(?:import|export)\s+(type\s+)?[^;'"]*?\bfrom\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm;
    for (const match of source.matchAll(importPattern)) {
      if (match[1]) continue; // `import type`
      const specifier = match[2] ?? match[3];
      if (!specifier) continue;

      if (specifier.startsWith('@/')) {
        problems.push({ file: rel, specifier, reason: 'the "@/" alias does not exist in Node' });
      } else if (specifier.startsWith('.')) {
        if (!/\.(js|mjs|cjs|json)$/.test(specifier)) {
          problems.push({ file: rel, specifier, reason: 'relative import without a file extension (add ".js")' });
        }
        const target = resolveSource(file, specifier);
        if (target) visit(target);
        else problems.push({ file: rel, specifier, reason: 'does not resolve to a source file' });
      }
    }
  };

  visit(entry);
  return { files, problems };
}
