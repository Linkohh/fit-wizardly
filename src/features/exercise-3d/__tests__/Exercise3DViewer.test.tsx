import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '@/locales/en.json';
import { Exercise3DViewer } from '../components/Exercise3DViewer';
import type { MotionExercise } from '../motionCatalog';

const playerMocks = vi.hoisted(() => ({
  load: vi.fn<(...args: unknown[]) => Promise<boolean>>(() => Promise.resolve(true)),
  play: vi.fn(),
  pause: vi.fn(),
  select: vi.fn(),
  compare: vi.fn(),
  setColors: vi.fn(),
  dispose: vi.fn(),
  speed: 1,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string>) => {
      const labels: Record<string, string> = en.exerciseGuide;
      const template = labels[key.replace(/^exerciseGuide\./, '')] ?? key;
      return params?.name ? template.replace('{{name}}', params.name) : template;
    },
  }),
}));

vi.mock('../vendor/player', () => ({
  ExercisePlayer: class MockExercisePlayer {
    load = playerMocks.load;
    play = playerMocks.play;
    pause = playerMocks.pause;
    select = playerMocks.select;
    compare = playerMocks.compare;
    setColors = playerMocks.setColors;
    dispose = playerMocks.dispose;
    get speed() {
      return playerMocks.speed;
    }
    set speed(value: number) {
      playerMocks.speed = value;
    }
  },
}));

const MOTION: MotionExercise = {
  id: 'barbell-squat',
  name: 'Barbell Squat',
  muscles: [
    { name: 'Quads', share: 1 },
    { name: 'Glutes', share: 0.9 },
  ],
  mistakes: [
    { id: 'knees', label: 'Knees cave in', region: 'knees' },
  ],
  frames: 120,
  fps: 30,
};

describe('Exercise3DViewer', () => {
  beforeEach(() => {
    window.localStorage.clear();
    playerMocks.speed = 1;
    playerMocks.load.mockReset().mockResolvedValue(true);
    playerMocks.play.mockClear();
    playerMocks.pause.mockClear();
    playerMocks.select.mockClear();
    playerMocks.compare.mockClear();
    playerMocks.dispose.mockClear();
  });

  it('loads the clip, drives muscle & mistake controls, switches body model, and disposes on unmount', async () => {
    const onUnavailable = vi.fn();
    const { unmount } = render(
      <Exercise3DViewer
        motion={MOTION}
        baseUrl="https://assets.example.com/3d"
        exerciseName="Barbell Squat"
        onUnavailable={onUnavailable}
      />
    );

    expect(
      screen.getByRole('img', { name: 'Interactive 3D form guide for Barbell Squat' })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(playerMocks.load).toHaveBeenCalledWith('barbell-squat', 'female', [1, 0.9]);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Quads' }));
    expect(playerMocks.select).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: 'Knees cave in' }));
    expect(playerMocks.compare).toHaveBeenCalledWith(
      { id: 'knees', label: 'Knees cave in', region: 'knees' },
      true
    );

    fireEvent.click(screen.getByRole('button', { name: 'Correct form' }));
    expect(playerMocks.compare).toHaveBeenCalledWith(
      { id: 'knees', label: 'Knees cave in', region: 'knees' },
      false
    );

    fireEvent.click(screen.getByRole('button', { name: 'Speed: 1×' }));
    expect(playerMocks.speed).toBe(0.5);

    fireEvent.click(screen.getByRole('button', { name: 'Male' }));
    await waitFor(() => {
      expect(playerMocks.load).toHaveBeenCalledWith('barbell-squat', 'male', [1, 0.9]);
    });

    expect(onUnavailable).not.toHaveBeenCalled();

    unmount();
    expect(playerMocks.dispose).toHaveBeenCalledTimes(1);
  });

  it('invokes onUnavailable when loading the clip fails', async () => {
    playerMocks.load.mockRejectedValueOnce(new Error('Network error'));
    const onUnavailable = vi.fn();

    render(
      <Exercise3DViewer
        motion={MOTION}
        baseUrl="https://assets.example.com/3d"
        exerciseName="Barbell Squat"
        onUnavailable={onUnavailable}
      />
    );

    await waitFor(() => {
      expect(onUnavailable).toHaveBeenCalledTimes(1);
    });
  });
});
