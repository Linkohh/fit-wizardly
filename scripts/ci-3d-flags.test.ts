import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const workflow = await readFile('.github/workflows/ci.yml', 'utf8');

describe('Android builds in CI', () => {
  it.each([
    'vars.ANDROID_PREVIEW_FEATURE_3D_EXERCISES',
    'vars.ANDROID_PREVIEW_EXERCISE_3D_BASE_URL',
    'vars.VITE_FEATURE_3D_EXERCISES',
    'vars.VITE_EXERCISE_3D_BASE_URL',
  ])('passes %s into the web build', (variable) => {
    expect(workflow).toContain(`\${{ ${variable} }}`);
  });
});
