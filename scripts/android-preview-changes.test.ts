import { describe, expect, it } from 'vitest';
import { needsPreviewBuild, publishedCommit } from './android-preview-changes.mjs';

const SHA = 'b56e7cedd0157717465cea3394f442cbc3105d27';

describe('needsPreviewBuild', () => {
  it('skips a build when only documentation changed', () => {
    expect(needsPreviewBuild(['README.md', 'docs/TESTING.md', 'docs/screenshots/home.png'])).toBe(false);
  });

  it('builds when anything else changed', () => {
    expect(needsPreviewBuild(['docs/TESTING.md', 'src/App.tsx'])).toBe(true);
    expect(needsPreviewBuild(['.github/workflows/ci.yml'])).toBe(true);
  });

  it('builds when the list is unknown, empty or possibly cut off', () => {
    expect(needsPreviewBuild(null)).toBe(true);
    expect(needsPreviewBuild([])).toBe(true);
    expect(needsPreviewBuild(Array.from({ length: 300 }, (_, i) => `docs/${i}.md`))).toBe(true);
  });
});

describe('publishedCommit', () => {
  it('reads the source commit from the release notes', () => {
    const notes = `Android build 291\n\n[Source commit](https://github.com/Linkohh/fit-wizardly/commit/${SHA})`;
    expect(publishedCommit(notes)).toBe(SHA);
  });

  it('returns null when the notes name no commit', () => {
    expect(publishedCommit('Android build 291')).toBeNull();
  });
});
