import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { EXERCISE_DATABASE } from '@/test/fixtures/exercises';
import type { WorkoutDay } from '@/types/fitness';
import { resetExercise3DNoticeForTests } from '@/features/exercise-3d/noticeConsent';
import { resetWebGLSupportCacheForTests } from '@/features/exercise-3d/webgl';
import { WorkoutDayCard } from './WorkoutDayCard';

vi.mock('@/features/exercise-3d/components/Exercise3DViewer', () => ({
  default: (props: { motion: { id: string }; initialMistakeId?: string | null }) => (
    <div data-testid="viewer">{props.motion.id}|{props.initialMistakeId ?? 'none'}</div>
  ),
}));

const bench = EXERCISE_DATABASE.find((exercise) => exercise.id === 'barbell_bench_press');

function buildDay(): WorkoutDay {
  if (!bench) throw new Error('fixture exercise barbell_bench_press is missing');
  return {
    dayIndex: 0,
    name: 'Full Body A',
    focusTags: ['full_body'],
    estimatedDuration: 12,
    exercises: [
      { exercise: bench, sets: 4, reps: '6-12', rir: 2, tempo: '2-0-2', restSeconds: 90, rationale: 'Test' },
    ],
  };
}

describe('WorkoutDayCard', () => {
  it('shows real numbers for sets, reps, RIR and rest, never a {{placeholder}}', () => {
    const { container } = render(<WorkoutDayCard day={buildDay()} planId="plan_test" onSwap={vi.fn()} />, {
      wrapper: MemoryRouter,
    });

    expect(screen.getByText('4 sets')).toBeInTheDocument();
    expect(screen.getByText('6-12 reps')).toBeInTheDocument();
    expect(screen.getByText('RIR 2')).toBeInTheDocument();
    expect(screen.getByText('90s rest')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(/\{\{/);
  });
});

describe('WorkoutDayCard 3D form guide', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetWebGLSupportCacheForTests();
    resetExercise3DNoticeForTests();
  });

  const renderCard = () =>
    render(<WorkoutDayCard day={buildDay()} planId="plan_test" onSwap={vi.fn()} />, { wrapper: MemoryRouter });

  function enable3d() {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.test/v2');
    resetWebGLSupportCacheForTests(true);
  }

  it('shows nothing 3D while the feature is off', () => {
    renderCard();
    expect(screen.queryByRole('button', { name: '3D Form' })).not.toBeInTheDocument();
  });

  it('opens the guide from the 3D Form button', async () => {
    enable3d();
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: '3D Form' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show 3D guide' }));
    expect(await screen.findByTestId('viewer')).toHaveTextContent('barbell-bench-press|none');
  });

  it('opens the guide on a mistake chosen under Tips, even without coaching cues', async () => {
    enable3d();
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Tips' }));
    fireEvent.click(screen.getAllByRole('button', { name: /^Avoid: / })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Show 3D guide' }));
    expect((await screen.findByTestId('viewer')).textContent).toMatch(/^barbell-bench-press\|(?!none)/);
  });
});
