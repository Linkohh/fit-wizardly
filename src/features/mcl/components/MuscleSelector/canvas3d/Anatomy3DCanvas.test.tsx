import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Anatomy3DCanvas, { type Anatomy3DCanvasProps } from './Anatomy3DCanvas';

const scene = vi.hoisted(() => ({
  load: vi.fn(() => Promise.resolve()),
  setAppearance: vi.fn(),
  setView: vi.fn(),
  setRotationEnabled: vi.fn(),
  pick: vi.fn(() => 'biceps-left' as string | null),
  dispose: vi.fn(),
}));

vi.mock('./anatomyScene', () => ({ createAnatomyScene: () => scene }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const props = (overrides: Partial<Anatomy3DCanvasProps> = {}): Anatomy3DCanvasProps => ({
  view: 'front',
  viewRequest: 0,
  layer: 'surface',
  selectedMuscles: [],
  hoveredMuscle: null,
  colorByGroup: true,
  enableTouchPreview: true,
  fallback: <div>2D diagram</div>,
  onMuscleHover: vi.fn(),
  onMuscleClick: vi.fn(),
  onUnavailable: vi.fn(),
  ...overrides,
});

const settle = () => act(async () => {});

function pointer(type: string, clientX: number, extra: { buttons?: number; pointerType?: string } = {}) {
  const { buttons = 0, pointerType = 'mouse' } = extra;
  const event = new MouseEvent(type, { bubbles: true, clientX, button: 0, buttons });
  Object.assign(event, { pointerId: 1, pointerType });
  fireEvent(screen.getByTestId('anatomy-3d-stage'), event);
}

describe('Anatomy3DCanvas', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it('shows the 2D diagram until the body has loaded', async () => {
    render(<Anatomy3DCanvas {...props()} />);
    expect(screen.getByText('2D diagram')).toBeInTheDocument();
    await settle();
    expect(screen.queryByText('2D diagram')).not.toBeInTheDocument();
  });

  it('selects the tapped muscle, but not at the end of a drag', async () => {
    const onMuscleClick = vi.fn();
    render(<Anatomy3DCanvas {...props({ onMuscleClick })} />);
    await settle();
    pointer('pointerdown', 10);
    pointer('pointerup', 12);
    expect(onMuscleClick).toHaveBeenCalledTimes(1);
    expect(onMuscleClick.mock.calls[0][0].id).toBe('biceps-left');
    pointer('pointerdown', 10);
    pointer('pointermove', 60, { buttons: 1 });
    pointer('pointerup', 60);
    expect(onMuscleClick).toHaveBeenCalledTimes(1);
  });

  it('locks rotation while a held finger previews, and selects nothing', async () => {
    const onTouchMuscleHover = vi.fn();
    const onMuscleClick = vi.fn();
    render(<Anatomy3DCanvas {...props({ onTouchMuscleHover, onMuscleClick })} />);
    await settle();
    vi.useFakeTimers();
    pointer('pointerdown', 10, { pointerType: 'touch' });
    act(() => vi.advanceTimersByTime(380));
    expect(scene.setRotationEnabled).toHaveBeenLastCalledWith(false);
    pointer('pointerup', 10, { pointerType: 'touch' });
    expect(scene.setRotationEnabled).toHaveBeenLastCalledWith(true);
    expect(onTouchMuscleHover.mock.calls[0][0].id).toBe('biceps-left');
    expect(onMuscleClick).not.toHaveBeenCalled();
  });

  it('offers the muscles of this view and layer as pressable buttons', async () => {
    const onMuscleClick = vi.fn();
    render(<Anatomy3DCanvas {...props({ onMuscleClick, selectedMuscles: ['biceps-left'], disabledMuscles: ['biceps-right'] })} />);
    await settle();
    const left = screen.getByRole('button', { name: 'Biceps (Left)' });
    expect(left).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(left);
    fireEvent.click(screen.getByRole('button', { name: 'Biceps (Right) (disabled)' }));
    expect(onMuscleClick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Brachialis/ })).not.toBeInTheDocument();
  });

  it('switches body without losing the selection, and remembers it', async () => {
    render(<Anatomy3DCanvas {...props({ selectedMuscles: ['biceps-left'] })} />);
    await settle();
    expect(scene.load).toHaveBeenLastCalledWith('female');
    fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.bodyMale' }));
    await settle();
    expect(scene.load).toHaveBeenLastCalledWith('male');
    expect(scene.setAppearance).toHaveBeenLastCalledWith(expect.objectContaining({ selected: ['biceps-left'] }));
    expect(window.localStorage.getItem('fitwizard.exercise3d.prefs.v1')).toContain('"male"');
  });

  it('turns the body back on a repeated view request and on reset', async () => {
    const { rerender } = render(<Anatomy3DCanvas {...props()} />);
    await settle();
    scene.setView.mockClear();
    rerender(<Anatomy3DCanvas {...props({ viewRequest: 1 })} />);
    fireEvent.click(screen.getByRole('button', { name: 'wizard.anatomy.reset_view' }));
    expect(scene.setView.mock.calls).toEqual([['front'], ['front']]);
  });

  it('keeps the body on screen when the other one cannot load', async () => {
    const onUnavailable = vi.fn();
    render(<Anatomy3DCanvas {...props({ onUnavailable })} />);
    await settle();
    scene.load.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    fireEvent.click(screen.getByRole('button', { name: 'exerciseGuide.bodyMale' }));
    await settle();
    expect(onUnavailable).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'exerciseGuide.bodyFemale' })).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('fitwizard.exercise3d.prefs.v1')).toContain('"female"');
  });

  it('reports a model that cannot load', async () => {
    scene.load.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    const onUnavailable = vi.fn();
    render(<Anatomy3DCanvas {...props({ onUnavailable })} />);
    await settle();
    expect(onUnavailable).toHaveBeenCalled();
    expect(screen.getByText('2D diagram')).toBeInTheDocument();
  });
});
