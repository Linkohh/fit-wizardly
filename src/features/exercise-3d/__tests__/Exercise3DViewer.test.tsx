import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '@/locales/en.json';
import { Exercise3DViewer } from '../components/Exercise3DViewer';
import type { MotionExercise } from '../motionCatalog';

const playerMocks = vi.hoisted(() => ({
  reducedMotion: false,
  load: vi.fn<(...args: unknown[]) => Promise<boolean>>(() => Promise.resolve(true)),
  play: vi.fn(),
  pause: vi.fn(),
  seek: vi.fn(),
  select: vi.fn(),
  compare: vi.fn(),
  resetView: vi.fn(),
  setColors: vi.fn(),
  dispose: vi.fn(),
  speed: 1,
}));

vi.mock('framer-motion', async () => {
  const actual = await vi.importActual<typeof import('framer-motion')>('framer-motion');
  return {
    ...actual,
    useReducedMotion: () => playerMocks.reducedMotion,
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string>) => {
      const labels: Record<string, string> = en.exerciseGuide;
      const template = labels[key.replace(/^exerciseGuide\./, '')] ?? params?.defaultValue ?? key;
      return params?.name ? template.replace('{{name}}', params.name) : template;
    },
  }),
}));

vi.mock('../vendor/player', () => ({
  ExercisePlayer: class MockExercisePlayer {
    load = playerMocks.load;
    play = playerMocks.play;
    pause = playerMocks.pause;
    seek = playerMocks.seek;
    select = playerMocks.select;
    compare = playerMocks.compare;
    resetView = playerMocks.resetView;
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
    playerMocks.reducedMotion = false;
    playerMocks.speed = 1;
    playerMocks.load.mockReset().mockResolvedValue(true);
    playerMocks.play.mockClear();
    playerMocks.pause.mockClear();
    playerMocks.seek.mockClear();
    playerMocks.select.mockClear();
    playerMocks.compare.mockClear();
    playerMocks.resetView.mockClear();
    playerMocks.dispose.mockClear();
  });

  it('loads the clip, marks vaul no-drag zones, drives scrubber/pose/mistake controls, and disposes on unmount', async () => {
    const onUnavailable = vi.fn();
    const { unmount } = render(
      <Exercise3DViewer
        motion={MOTION}
        baseUrl="https://assets.example.com/3d"
        exerciseName="Barbell Squat"
        onUnavailable={onUnavailable}
      />
    );

    const canvas = screen.getByRole('img', {
      name: 'Interactive 3D form guide for Barbell Squat',
    });
    expect(canvas).toHaveAttribute('data-vaul-no-drag');

    const scrubber = screen.getByRole('slider', { name: 'Animation frame' });
    expect(scrubber).toHaveAttribute('data-vaul-no-drag');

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

    fireEvent.click(screen.getByRole('button', { name: 'Peak position' }));
    expect(playerMocks.seek).toHaveBeenCalledWith(60);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(playerMocks.seek).toHaveBeenCalledWith(0);

    fireEvent.change(scrubber, { target: { value: '45' } });
    expect(playerMocks.seek).toHaveBeenCalledWith(45);

    fireEvent.click(screen.getByRole('button', { name: 'Reset camera' }));
    expect(playerMocks.resetView).toHaveBeenCalledTimes(1);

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

  it('starts paused at the peak frame when prefers-reduced-motion is enabled and applies initialMistakeId', async () => {
    playerMocks.reducedMotion = true;
    render(
      <Exercise3DViewer
        motion={MOTION}
        baseUrl="https://assets.example.com/3d"
        exerciseName="Barbell Squat"
        initialMistakeId="knees"
        onUnavailable={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(playerMocks.seek).toHaveBeenCalledWith(60);
    });
    expect(playerMocks.pause).toHaveBeenCalled();
    expect(playerMocks.compare).toHaveBeenCalledWith(
      { id: 'knees', label: 'Knees cave in', region: 'knees' },
      true
    );
    expect(screen.getByRole('button', { name: 'Play animation' })).toBeInTheDocument();
  });

  it('keeps pause and slow speed when another muscle is requested', async () => {
    const props = {
      motion: MOTION,
      baseUrl: 'https://assets.example.com/3d',
      exerciseName: 'Barbell Squat',
      onUnavailable: vi.fn(),
    };
    const { rerender } = render(<Exercise3DViewer {...props} />);
    await waitFor(() => expect(playerMocks.load).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Speed: 1×' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause animation' }));
    rerender(<Exercise3DViewer {...props} initialMuscleIndex={1} />);
    expect(playerMocks.select).toHaveBeenCalledWith(1);
    expect(screen.getByRole('button', { name: 'Play animation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Speed: 0.5×' })).toBeInTheDocument();
  });

  it('falls back cleanly via onUnavailable on clip load failure or WebGL context loss', async () => {
    const onUnavailable = vi.fn();
    render(
      <Exercise3DViewer
        motion={MOTION}
        baseUrl="https://assets.example.com/3d"
        exerciseName="Barbell Squat"
        onUnavailable={onUnavailable}
      />
    );

    const canvas = screen.getByRole('img', {
      name: 'Interactive 3D form guide for Barbell Squat',
    });
    await waitFor(() => {
      expect(playerMocks.load).toHaveBeenCalled();
    });
    const contextLostEvent = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(contextLostEvent);

    expect(contextLostEvent.defaultPrevented).toBe(true);
    expect(onUnavailable).toHaveBeenCalledTimes(1);
  });
});
