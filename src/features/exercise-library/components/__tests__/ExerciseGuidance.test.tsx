import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ExerciseDemonstration } from '../ExerciseDemonstration';
import { sourceGuide, sourceSteps, splitInstructions } from '../../splitInstructions';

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

function ExerciseWithInfo({ id }: { id: string }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  return (
    <>
      <ExerciseDemonstration id={id} name="Exercise" infoTarget={target}>
        Original diagram
      </ExerciseDemonstration>
      <details>
        <summary>Details</summary>
        <div ref={setTarget} />
      </details>
    </>
  );
}

function showExercise(id: string) {
  return render(<ExerciseWithInfo id={id} />);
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
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.loadDemo' }));
  const video = await screen.findByLabelText('exerciseGuide.demo');
  expect(video).not.toHaveAttribute('autoplay');
  expect(video).toHaveAttribute('controls');
  expect(screen.getByText('CC BY-SA 4.0')).not.toBeVisible();
  expect(screen.queryByText('exerciseGuide.demoDetails')).toBeNull();
  fireEvent.click(screen.getByText('Details'));
  expect(screen.getByRole('link', { name: 'CrossFitOS' })).toBeVisible();
  expect(screen.getByText('CC BY-SA 4.0')).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('common.loading');
  fireEvent.loadedData(video);
  expect(screen.queryByRole('status')).toBeNull();
  fireEvent.change(screen.getByLabelText('exerciseGuide.speed'), { target: { value: '0.5' } });
  expect(video).toHaveProperty('playbackRate', 0.5);
  fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.positions' }));
  expect(screen.getAllByRole('img')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.video' }));
  const resumed = screen.getByLabelText('exerciseGuide.demo');
  fireEvent.loadStart(resumed);
  expect(screen.getByRole('status')).toBeVisible();
  fireEvent.loadedMetadata(resumed);
  expect(resumed).toHaveProperty('playbackRate', 0.5);
  fireEvent.error(resumed);
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.getAllByRole('img')).toHaveLength(2);
  fireEvent.error(screen.getAllByRole('img')[0]);
  expect(screen.getByText('Original diagram')).toBeVisible();
});

it('uses source headings and preserves quantities and warnings in order', () => {
  expect(sourceSteps('• Start: Brace. • Lift 2.5 kg • Caution: Stop if painful.')).toEqual([
    { label: 'Start', text: 'Brace.' },
    { label: '', text: 'Lift 2.5 kg' },
    { label: 'Caution', text: 'Stop if painful.' },
  ]);
  expect(sourceSteps('1. Préparation: Debout. 2. Descendre.')).toHaveLength(2);
  expect(sourceSteps('Important setup. • Move • Rest')).toEqual([]);
  expect(sourceSteps('• One sentence.')).toEqual([]);
});

it('preserves introductions and attaches standalone headings to the next step', () => {
  expect(sourceGuide('Check the setup. • Position: • Sit. • Lift.')).toEqual({
    intro: 'Check the setup.',
    steps: [
      { label: 'Position', text: 'Sit.' },
      { label: '', text: 'Lift.' },
    ],
  });
  expect(sourceGuide('Intro • Only one')).toEqual({ intro: '', steps: [] });
});

it('switches pose views without autoplay and restores the diagram on image failure', async () => {
  const base = 'https://crossfitos.com/exercises/plank/';
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        id: 'plank',
        motion: 'still',
        frames: ['left', 'start', 'right'].map((view) => ({ url: base + view + '.webp?k=test' })),
        attribution: { license: 'CC-BY-SA-4.0', text: 'CrossFitOS' },
        media_expires_at: new Date(Date.now() + 120000).toISOString(),
      })
    )
  );
  const { container } = showExercise('wger:458');
  fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.loadDemo' }));
  const pose = await screen.findByRole('img');
  expect(container.querySelector('video')).toBeNull();
  expect(pose).toHaveAttribute('src', base + 'start.webp?k=test');
  fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.right' }));
  expect(screen.getByRole('img')).toHaveAttribute('src', base + 'right.webp?k=test');
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByText('Original diagram')).toBeVisible();
});

it('keeps cautions and decimals with their original action and avoids numbering background prose', () => {
  const source = 'Stand upright. Hold 2.5 kg. Do not twist. Lower slowly.';
  const guide = sourceGuide(source);
  expect(guide.steps.map((step) => step.text)).toEqual([
    'Stand upright.',
    'Hold 2.5 kg. Do not twist.',
    'Lower slowly.',
  ]);
  expect(guide.steps.map((step) => step.text).join(' ')).toBe(source);
  expect(sourceGuide('This exercise uses a bench. Lift slowly.').steps).toEqual([]);
});

it('keeps a reference URL intact when formatting consecutive actions', () => {
  const source = 'Sit upright. Hold still. See https://example.org/Guide.A';
  expect(sourceGuide(source).steps.map((step) => step.text)).toEqual([
    'Sit upright.',
    'Hold still. See https://example.org/Guide.A',
  ]);
});

it('keeps section headings and warnings in the order supplied', () => {
  const guide = sourceGuide(
    'Use a bench. Starting position: Sit upright. Execution: Lift slowly. Common mistakes: Moving too fast.'
  );
  expect(guide.intro).toBe('Use a bench.');
  expect(guide.steps).toEqual([
    { label: 'Starting position', text: 'Sit upright.' },
    { label: 'Execution', text: 'Lift slowly.' },
    { label: 'Common mistakes', text: 'Moving too fast.' },
  ]);
});

it('keeps setup before consecutive instructions and preserves counts', () => {
  const guide = sourceGuide('Use a bench. Sit upright. Lower slowly.');
  expect(guide.intro).toBe('Use a bench.');
  expect(guide.steps.map((step) => step.text)).toEqual(['Sit upright.', 'Lower slowly.']);
  expect(sourceGuide('Squat. (count 1) Stand. (count 2) Repeat.').steps).toEqual([]);
});

it('recognizes source list markers without breaking hyphenated terms or ranges', () => {
  expect(
    sourceGuide('-Stand hip-width apart -Hold for 2-3 seconds').steps.map((step) => step.text)
  ).toEqual(['Stand hip-width apart', 'Hold for 2-3 seconds']);
  expect(sourceGuide('(A) Reach. (B) Return.').steps.map((step) => step.text)).toEqual([
    'Reach.',
    'Return.',
  ]);
});

it('requests only the selected demo and resets consent on exercise change', async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', request);
  const { rerender } = showExercise('wger:1551');
  const button = screen.getByRole('button', { name: 'exerciseGuide.loadDemo' });
  expect(button).toHaveAccessibleDescription('exerciseGuide.demoNotice');
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(await screen.findByText('exerciseGuide.demoUnavailable')).toBeVisible();
  expect(screen.getByText('Original diagram')).toBeVisible();
  rerender(
    <ExerciseDemonstration infoTarget={null} id="wger:458" name="Plank">
      Plank diagram
    </ExerciseDemonstration>
  );
  expect(screen.getByRole('button', { name: 'exerciseGuide.loadDemo' })).toBeVisible();
  expect(request).toHaveBeenCalledTimes(1);
});

it('offers a choice without automatically playing a different movement', async () => {
  const item = { id: 'push-up', name: 'Push-Up', motion: 'rep' };
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json([item]))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', request);
  render(
    <ExerciseDemonstration
      infoTarget={null}
      id="wger:203"
      name="Exercise"
      searchName="Dumbbell Goblet Squat"
    >
      Diagram
    </ExerciseDemonstration>
  );
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.loadDemo' }));
  const option = await screen.findByRole('button', { name: 'Push-Up' });
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0]).toContain('q=Dumbbell+Goblet+Squat');
  fireEvent.click(option);
  expect(await screen.findByText('exerciseGuide.demoUnavailable')).toBeVisible();
  expect(request.mock.calls[1][0]).toContain('selected=push-up');
  expect(screen.getByText('Diagram')).toBeVisible();
});

it('does not send a private name, search as you type or play an empty match', async () => {
  const request = vi.fn().mockResolvedValue(Response.json([]));
  vi.stubGlobal('fetch', request);
  showExercise('custom:1');
  fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.loadDemo' }));
  const field = screen.getByRole('searchbox');
  expect(field).toHaveValue('');
  fireEvent.change(field, { target: { value: 'squat' } });
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.searchDemos' }));
  expect(await screen.findByText('exerciseGuide.noDemoMatches')).toBeVisible();
  expect(request).toHaveBeenCalledTimes(1);
});

it('exits loading when a request times out and allows a manual retry', async () => {
  vi.useFakeTimers();
  try {
    const request = vi.fn().mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal('fetch', request);
    showExercise('wger:1551');
    fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.loadDemo' }));
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole('status')).toHaveTextContent('exerciseGuide.demoUnavailable');
    fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.retryDemo' }));
    expect(request).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent('common.loading');
  } finally {
    vi.useRealTimers();
  }
});

it('loads the attached wger video only after consent and recovers on media errors', () => {
  vi.stubGlobal('fetch', vi.fn());
  const { container } = showExercise('wger:12');
  expect(container.querySelector('video')).toBeNull();
  const load = screen.getByRole('button', { name: 'exerciseGuide.loadDemo' });
  expect(load).toHaveAccessibleDescription('exerciseGuide.wgerDemoNotice');
  fireEvent.click(load);
  const video = screen.getByLabelText('exerciseGuide.demo');
  expect(video.getAttribute('src')).toMatch(/^https:\/\/wger.de\/media\/exercise-video\/12\//);
  expect(video).not.toHaveAttribute('autoplay');
  expect(screen.getByText(/wger · Goulart/)).not.toBeVisible();
  expect(screen.queryByText('exerciseGuide.demoDetails')).toBeNull();
  fireEvent.click(screen.getByText('Details'));
  expect(screen.getByText(/wger · Goulart/)).toBeVisible();
  fireEvent.error(video);
  expect(screen.getByText('Original diagram')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.retryDemo' }));
  expect(screen.getByLabelText('exerciseGuide.demo')).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();
});
