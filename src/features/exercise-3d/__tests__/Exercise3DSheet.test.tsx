import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { Exercise3DSheet } from '../components/Exercise3DSheet';
import { getAvailableExercise3D } from '../availability';
import { resetExercise3DNoticeForTests } from '../noticeConsent';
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
  resetExercise3DNoticeForTests();
});
const showGuide = () => fireEvent.click(screen.getByRole('button', { name: 'Show 3D guide' }));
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

  it('shows the download notice first and loads nothing until asked', async () => {
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={vi.fn()} />);
    expect(screen.getByText(/receives your IP address/)).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByTestId('viewer')).not.toBeInTheDocument();
    showGuide();
    expect(await screen.findByTestId('viewer')).toBeInTheDocument();
  });

  it('does not ask again for the rest of the visit', async () => {
    const { rerender } = render(<Exercise3DSheet target={{ exercise: bench }} onClose={vi.fn()} />);
    showGuide();
    await screen.findByTestId('viewer');
    rerender(<Exercise3DSheet target={null} onClose={vi.fn()} />);
    rerender(<Exercise3DSheet target={{ exercise: bench, mistakeId: 'flare' }} onClose={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Show 3D guide' })).not.toBeInTheDocument();
    expect(await screen.findByTestId('viewer')).toHaveTextContent('flare');
  });

  it('opens the viewer on the chosen mistake, without inline credits', async () => {
    render(<Exercise3DSheet target={{ exercise: bench, mistakeId: 'flare' }} onClose={vi.fn()} />);
    showGuide();
    expect(await screen.findByTestId('viewer')).toHaveTextContent('barbell-bench-press|flare');
    expect(screen.getByRole('dialog', { name: 'Bench Press' })).toBeInTheDocument();
    expect(screen.queryByText(/Mustafa Cihat Aykaş/)).not.toBeInTheDocument();
    expect(screen.queryByText(/receives your IP address/)).not.toBeInTheDocument();
  });

  it('says so when the viewer cannot load', async () => {
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={vi.fn()} />);
    showGuide();
    fireEvent.click(await screen.findByTestId('viewer'));
    expect(screen.getByRole('status')).toHaveTextContent('3D guide couldn’t load');
    expect(screen.queryByTestId('viewer')).not.toBeInTheDocument();
  });

  it('stays on the screen underneath when the player cannot be downloaded', async () => {
    viewerChunk.missing = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Exercise3DSheet target={{ exercise: bench }} onClose={vi.fn()} />);
    showGuide();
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
    showGuide();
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
