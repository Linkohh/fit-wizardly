import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

/**
 * The 3D guide and the exercise detail window follow the app's light or dark theme,
 * so they use theme tokens. (Video players are always black and live elsewhere.)
 */
const FILES = [
  'src/features/exercise-3d/components/Exercise3DViewer.tsx',
  'src/features/exercise-3d/components/Exercise3DSheet.tsx',
  'src/features/exercise-library/components/ExerciseLibraryDetailModal.tsx',
  'src/features/exercise-library/components/ExerciseInstructions.tsx',
  'src/features/exercise-library/components/ExerciseCredits.tsx',
  'src/features/exercise-library/components/DemoFinder.tsx',
];
const FIXED = /(?:text-white|(?:bg|border|divide)-(?:white|black)\b|text-violet-[12]|rgba\(1\d,)/;

describe('theme colors', () => {
  it.each(FILES)('%s has no dark-only colors', async (file) => {
    const offending = (await readFile(file, 'utf8'))
      .split('\n')
      // White text on a filled violet button reads in both themes.
      .filter((line) => FIXED.test(line) && !line.includes('bg-violet-700 text-white'));
    expect(offending).toEqual([]);
  });
});
