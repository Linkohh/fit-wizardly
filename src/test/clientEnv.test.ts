import { describe, expect, it } from 'vitest';

/**
 * Vite writes the value of a `VITE_` variable into the app only where the code
 * names it. Read `import.meta.env` any other way (a computed key, the object
 * passed around or spread) and every `VITE_` value on the build machine is
 * written in, including ones nothing uses, such as a key left in `.env.local`.
 */
const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/test/**', '!/src/**/*.test.{ts,tsx}'], {
  eager: true,
  query: '?raw',
  import: 'default',
});

const WHOLE_ENV = /import\.meta\.env(?!\??\.[A-Za-z_])/;

describe('client environment variables', () => {
  it('are only read by name, so unused ones never reach the app', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100);
    const offenders = Object.entries(sources)
      .filter(([, code]) => WHOLE_ENV.test(code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')))
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });
});
