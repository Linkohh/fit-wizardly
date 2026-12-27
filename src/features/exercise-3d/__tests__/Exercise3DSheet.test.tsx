import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { Exercise3DSheet } from '../components/Exercise3DSheet';
import { getAvailableExercise3D } from '../availability';
import { getPinnedMotionExercise } from '../motionCatalog';
import { EXERCISE_3D_MOTION_MAP } from '../motionMap';
import { resetWebGLSupportCacheForTests } from '../webgl';

vi.mock('../components/Exercise3DViewer', () => ({
  default: (props: { motion: { id: string }; initialMistakeId?: string | null; onUnavailable: () => void }) => (
    <button type="button" data-testid="viewer" onClick={props.onUnavailable}>
      {props.motion.id}|{props.initialMistakeId ?? 'none'}
    </button>
  ),
}));

const bench = { id: 'bench_press', name: 'Bench Press' };

function enable3d() {
  vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
  vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.test/v2');
  resetWebGLSupportCacheForTests(true);
}

beforeEach(enable3d);
afterEach(() => {
  vi.unstubAllEnvs();
  resetWebGLSupportCacheForTests();
});

describe('getAvailableExercise3D', () => {
  it('has offline metadata for every mapped clip', () => {
    const missing = Object.values(EXERCISE_3D_MOTION_MAP).filter((id) => !getPinnedMotionExercise(id));
    expect(missing).toEqual([]);
  });

  it('is null when the feature is off, WebGL is missing or the lift is unmapped', () => {
    expect(getAvailableExercise3D(bench)?.motion.id).toBe('barbell-bench-press');
    expect(getAvailableExercise3D({ id: 'custom:1', name: 'Mystery lift' })).toBeNull();
    resetWebGLSupportCacheForTests(false);
    expect(getAvailableExercise3D(bench)).toBeNull();
    resetWebGLSupportCacheForTests(true);
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'false');
    expect(getAvailableExercise3D(bench)).toBeNull();
  });
});

describe('Exercise3DSheet', () => {
  it('renders nothing without a target', () => {
    render(<Exercise3DSheet target={null} onClose={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the viewer on the chosen mistake, with credits and the download notice', async () => {
    render(<Exercise3DSheet target={{ exercise: bench, mistakeId: 'flare' }} onClose={vi.fn()} />);
    expect(await screen.findByTestId('viewer')).toHaveTextContent('barbell-bench-press|flare');
    expect(screen.getByRole('dialog', { name: 'Bench Press' })).toBeInTheDocument();
    expect(screen.getByText(/Mustafa Cihat Aykaş/)).toBeInTheDocument();
    expect(screen.getByText(/receives your IP address/)).toBeInTheDocument();
  });

  it('says so when the viewer cannot load', async () => {
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={vi.fn()} />);
    fireEvent.click(await screen.findByTestId('viewer'));
    expect(screen.getByRole('status')).toHaveTextContent('3D guide couldn’t load');
    expect(screen.queryByTestId('viewer')).not.toBeInTheDocument();
  });

  it('asks to close', async () => {
    const onClose = vi.fn();
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={onClose} />);
    await screen.findByTestId('viewer');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
