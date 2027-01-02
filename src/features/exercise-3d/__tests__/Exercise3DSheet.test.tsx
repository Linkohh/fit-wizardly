import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { Exercise3DSheet } from '../components/Exercise3DSheet';
import { getAvailableExercise3D } from '../availability';
import { getPinnedMotionExercise } from '../motionCatalog';
import { EXERCISE_3D_MOTION_MAP } from '../motionMap';
import { resetWebGLSupportCacheForTests } from '../webgl';

// Throwing on render is how React reports a lazy chunk that failed to download.
const viewerChunk = vi.hoisted(() => ({ missing: false }));

vi.mock('../components/Exercise3DViewer', () => ({
  default: (props: { motion: { id: string }; initialMistakeId?: string | null; onUnavailable: () => void }) => {
    if (viewerChunk.missing) throw new Error('Failed to fetch dynamically imported module');
    return (
    <button type="button" data-testid="viewer" onClick={props.onUnavailable}>
      {props.motion.id}|{props.initialMistakeId ?? 'none'}
    </button>
    );
  },
}));

const bench = { id: 'bench_press', name: 'Bench Press' };

function enable3d() {
  vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
  vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.test/v2');
  resetWebGLSupportCacheForTests(true);
}

beforeEach(() => {
  enable3d();
});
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

  it('opens the viewer straight away, with no download notice', async () => {
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={vi.fn()} />);
    expect(await screen.findByTestId('viewer')).toBeInTheDocument();
    expect(screen.queryByText(/IP address/i)).not.toBeInTheDocument();
  });

  it('opens the viewer on the chosen mistake, without inline credits', async () => {
    render(<Exercise3DSheet target={{ exercise: bench, mistakeId: 'flare' }} onClose={vi.fn()} />);
    expect(await screen.findByTestId('viewer')).toHaveTextContent('barbell-bench-press|flare');
    expect(screen.getByRole('dialog', { name: 'Bench Press' })).toBeInTheDocument();
    expect(screen.queryByText(/Mustafa Cihat Aykaş/)).not.toBeInTheDocument();
  });

  it('says so when the viewer cannot load', async () => {
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={vi.fn()} />);
    fireEvent.click(await screen.findByTestId('viewer'));
    expect(screen.getByRole('status')).toHaveTextContent('3D guide couldn’t load');
    expect(screen.queryByTestId('viewer')).not.toBeInTheDocument();
  });

  it('stays on the screen underneath when the player cannot be downloaded', async () => {
    viewerChunk.missing = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={vi.fn()} />);
    expect(await screen.findByText(/3D guide couldn’t load/)).toBeInTheDocument();
    viewerChunk.missing = false;
    vi.mocked(console.error).mockRestore();
  });

  it('asks to close', async () => {
    const onClose = vi.fn();
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={onClose} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('Exercise3DSheet across screen changes', () => {
  const resize = (width: number) =>
    act(() => {
      window.innerWidth = width;
      window.dispatchEvent(new Event('resize'));
    });
  afterEach(() => resize(1024));

  it('keeps the guide mounted when a foldable opens', async () => {
    resize(390);
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={vi.fn()} />);
    const viewer = await screen.findByTestId('viewer');
    resize(1100);
    expect(screen.getByTestId('viewer')).toBe(viewer);
  });

  it('has a labelled close button on a phone', async () => {
    resize(390);
    const onClose = vi.fn();
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close exercise details' }));
    expect(onClose).toHaveBeenCalled();
  });
});
