import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetWebGLSupportCacheForTests } from '@/features/exercise-3d/webgl';
import { MuscleSelector } from './MuscleSelector';

const model = vi.hoisted(() => ({ fails: false, loaded: vi.fn() }));

vi.mock('./canvas3d/Anatomy3DCanvas', () => ({
  default: ({ onUnavailable }: { onUnavailable: () => void }) => {
    model.loaded();
    if (model.fails) throw new Error('chunk failed');
    return (
      <button type="button" onClick={onUnavailable}>
        lose context
      </button>
    );
  },
}));

const diagramMuscle = () => document.querySelector('path[role="button"]');

describe('MuscleSelector 3D mode', () => {
  beforeEach(() => {
    window.localStorage.clear();
    model.fails = false;
    model.loaded.mockClear();
    resetWebGLSupportCacheForTests(true);
  });
  afterEach(() => resetWebGLSupportCacheForTests());

  it('stays on the 2D diagram unless 3D is asked for', () => {
    render(<MuscleSelector />);
    expect(diagramMuscle()).not.toBeNull();
    expect(model.loaded).not.toHaveBeenCalled();
    expect(screen.getByTestId('sculpt-slider')).toBeInTheDocument();
  });

  it('stays on the 2D diagram without WebGL', () => {
    resetWebGLSupportCacheForTests(false);
    render(<MuscleSelector renderMode="3d" />);
    expect(diagramMuscle()).not.toBeNull();
    expect(model.loaded).not.toHaveBeenCalled();
  });

  it('shows the 3D body, and goes back to 2D with the selection when it is lost', async () => {
    const onSelectionChange = vi.fn();
    render(
      <MuscleSelector renderMode="3d" selectedMuscles={['pectoralis-major-left']} onSelectionChange={onSelectionChange} />,
    );
    expect(screen.queryByTestId('sculpt-slider')).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'lose context' }));
    await waitFor(() => expect(diagramMuscle()).not.toBeNull());
    expect(screen.getByRole('button', { name: /Pectoralis Major \(Left\)/, pressed: true })).toBeInTheDocument();
    expect(screen.getByTestId('sculpt-slider')).toBeInTheDocument();
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  it('falls back to 2D when the 3D view fails to start', async () => {
    model.fails = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<MuscleSelector renderMode="3d" />);
    await waitFor(() => expect(diagramMuscle()).not.toBeNull());
  });
});
