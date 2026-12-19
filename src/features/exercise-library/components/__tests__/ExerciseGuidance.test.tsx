import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ExerciseDemonstration } from '../ExerciseDemonstration';
import { splitInstructions } from '../../splitInstructions';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('framer-motion', () => ({ useReducedMotion: () => true }));

afterEach(() => vi.unstubAllGlobals());

it('separates bullets and numbered steps without splitting weights or ranges', () => {
  expect(splitInstructions('• Stand • Lift 2.5 kg • Hold 2-3 seconds')).toEqual([
    'Stand',
    'Lift 2.5 kg',
    'Hold 2-3 seconds',
  ]);
  expect(splitInstructions('1. Brace 2. Lower')).toEqual(['Brace', 'Lower']);
  expect(splitInstructions('Repeat set 1. Rest.')).toEqual(['Repeat set 1. Rest.']);
});

function showExercise(id: string) {
  return render(
    <ExerciseDemonstration id={id} name="Exercise">
      Original diagram
    </ExerciseDemonstration>
  );
}

it('avoids external calls for an unmatched exercise', () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  showExercise('wger:203');
  expect(request).not.toHaveBeenCalled();
  expect(screen.getByText('Original diagram')).toBeVisible();
});

it('respects reduced motion and falls back through frames to the original diagram', async () => {
  const base = 'https://crossfitos.com/exercises/push-up/';
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        id: 'push-up',
        clip: { url: base + 'clip.mp4?k=test', type: 'video/mp4' },
        frames: ['start', 'peak'].map((name) => ({ url: base + name + '.webp?k=test' })),
        attribution: { license: 'CC-BY-SA-4.0', text: 'CrossFitOS' },
        media_expires_at: new Date(Date.now() + 120000).toISOString(),
      })
    )
  );
  showExercise('wger:1551');
  const video = await screen.findByLabelText('exerciseGuide.demo');
  expect(video).not.toHaveAttribute('autoplay');
  expect(video).toHaveAttribute('controls');
  fireEvent.error(video);
  expect(screen.getAllByRole('img')).toHaveLength(2);
  fireEvent.error(screen.getAllByRole('img')[0]);
  expect(screen.getByText('Original diagram')).toBeVisible();
});
