import { describe, expect, it } from 'vitest';
import vercel from '../../../../vercel.json';

const HOST = 'https://fitwizard-3d-assets.pages.dev';
const policy =
  vercel.headers.flatMap((rule) => rule.headers).find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
const sources = (directive: string) =>
  policy.split(';').map((part) => part.trim().split(' ')).find((part) => part[0] === directive) ?? [];

describe('Content-Security-Policy for the 3D file host', () => {
  it.each(['connect-src', 'img-src'])('allows the host in %s', (directive) => {
    expect(sources(directive)).toContain(HOST);
  });

  it('never allows every Pages site or the host for scripts', () => {
    expect(policy).not.toContain('*.pages.dev');
    expect(sources('script-src')).not.toContain(HOST);
  });
});
