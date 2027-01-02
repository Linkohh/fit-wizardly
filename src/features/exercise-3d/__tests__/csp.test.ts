import { describe, expect, it } from 'vitest';
import vercel from '../../../../vercel.json';

const policy =
  vercel.headers.flatMap((rule) => rule.headers).find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
const sources = (directive: string) =>
  policy.split(';').map((part) => part.trim().split(' ')).find((part) => part[0] === directive) ?? [];

describe('Content-Security-Policy for the 3D files', () => {
  it('never lets the browser contact the 3D file host directly', () => {
    expect(policy).not.toContain('pages.dev');
  });

  it.each(['connect-src', 'img-src'])('allows our own proxy in %s', (directive) => {
    expect(sources(directive)).toContain("'self'");
  });
});

describe('Vercel rewrite for the 3D files', () => {
  it('sends clean paths to the proxy before the general /api rule', () => {
    const rules = vercel.rewrites.map((rule) => rule.source);
    expect(vercel.rewrites[0]).toEqual({
      source: '/api/exercise-3d/(.*)',
      destination: '/api/exercise-3d?path=$1',
    });
    expect(rules.indexOf('/api/(.*)')).toBeGreaterThan(0);
  });
});
