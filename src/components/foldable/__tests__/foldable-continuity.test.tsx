import { useEffect, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExerciseDetailModal } from '@/components/exercises/ExerciseDetailModal';
import { useCircleStore } from '@/stores/circleStore';
import { useAuthStore } from '@/stores/authStore';
import { INITIAL_FOLDABLE_STATE, useFoldableStore } from '@/stores/useFoldableStore';
import type { Exercise } from '@/types/fitness';
import { AdaptiveNavigationShell } from '../AdaptiveNavigationShell';
import { FoldableSplitPane } from '../FoldableSplitPane';
import { TabletopSplitView } from '../TabletopSplitView';

const supabaseMock = vi.hoisted(() => {
  const channel = { on: vi.fn(), subscribe: vi.fn() };
  return {
    channel,
    createChannel: vi.fn(() => channel),
    removeChannel: vi.fn(),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    insert: null as null | ((payload: { new: { id: string } }) => Promise<void>),
  };
});

vi.mock('@/lib/supabase', () => {
  const query = {
    select: () => query,
    eq: () => query,
    single: async () => ({ data: { id: 'activity-1' }, error: null }),
  };
  supabaseMock.channel.on.mockImplementation((_type, _filter, handler) => {
    supabaseMock.insert = handler;
    return supabaseMock.channel;
  });
  supabaseMock.channel.subscribe.mockReturnValue(supabaseMock.channel);
  return {
    isSupabaseConfigured: () => true,
    supabase: {
      auth: {
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: supabaseMock.onAuthStateChange,
      },
      channel: supabaseMock.createChannel,
      removeChannel: supabaseMock.removeChannel,
      from: () => query,
    },
  };
});

const transitions: Array<Partial<ReturnType<typeof useFoldableStore.getState>>> = [
  { windowSizeClass: 'expanded' },
  { posture: 'book', segmentCount: 2, hingeRect: { x: 440, y: 0, width: 20, height: 800 } },
  { posture: 'tabletop', hingeRect: { x: 0, y: 440, width: 800, height: 20 } },
  { windowSizeClass: 'compact', posture: 'flat', segmentCount: 1, hingeRect: null },
  { windowSizeClass: 'expanded' },
];

function foldThrough() {
  for (const state of transitions) act(() => useFoldableStore.setState(state));
}

afterEach(() => useFoldableStore.setState(INITIAL_FOLDABLE_STATE));

describe('continuity across folds', () => {
  it('keeps one mount, its input and scroll, and one of each subscription', async () => {
    const mounted = vi.fn();

    function Page() {
      const [value, setValue] = useState('');
      useEffect(() => {
        mounted();
        void useAuthStore.getState().initialize();
        // The circle layout and its feed both ask for the same live feed.
        const first = useCircleStore.getState().subscribeToActivities('circle-1');
        const second = useCircleStore.getState().subscribeToActivities('circle-1');
        return () => {
          first();
          second();
        };
      }, []);
      return (
        <div data-testid="scroller">
          <input aria-label="notes" value={value} onChange={(event) => setValue(event.target.value)} />
        </div>
      );
    }

    useFoldableStore.setState({ isNativeCapacitor: true });
    const view = render(
      <MemoryRouter>
        <AdaptiveNavigationShell>
          <FoldableSplitPane primary={<TabletopSplitView top={<Page />} bottom={null} />} secondary={null} />
        </AdaptiveNavigationShell>
      </MemoryRouter>,
    );
    await act(async () => {});
    fireEvent.change(screen.getByLabelText('notes'), { target: { value: 'kept' } });
    screen.getByTestId('scroller').scrollTop = 120;

    foldThrough();

    expect(mounted).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('notes')).toHaveValue('kept');
    expect(screen.getByTestId('scroller').scrollTop).toBe(120);
    expect(supabaseMock.onAuthStateChange).toHaveBeenCalledTimes(1);
    expect(supabaseMock.createChannel).toHaveBeenCalledTimes(1);

    view.unmount();
    expect(supabaseMock.removeChannel).toHaveBeenCalledTimes(1);
  });

  it('adds a live activity once, and resubscribes after everyone has left', async () => {
    supabaseMock.createChannel.mockClear();
    supabaseMock.removeChannel.mockClear();
    useCircleStore.setState({ activities: [] });
    const { subscribeToActivities } = useCircleStore.getState();

    const first = subscribeToActivities('circle-2');
    const second = subscribeToActivities('circle-2');
    await supabaseMock.insert?.({ new: { id: 'activity-1' } });
    await supabaseMock.insert?.({ new: { id: 'activity-1' } });
    expect(useCircleStore.getState().activities).toHaveLength(1);

    first();
    first();
    expect(supabaseMock.removeChannel).not.toHaveBeenCalled();
    second();
    expect(supabaseMock.removeChannel).toHaveBeenCalledTimes(1);

    subscribeToActivities('circle-2')();
    expect(supabaseMock.createChannel).toHaveBeenCalledTimes(2);
    const [opening, reopening] = supabaseMock.createChannel.mock.calls as unknown as string[][];
    expect(reopening[0]).not.toBe(opening[0]);
  });

  it('keeps an open exercise modal and its tab when the window grows', () => {
    const exercise = {
      id: 'x',
      name: 'Push-up',
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      equipment: ['bodyweight'],
      patterns: [],
      cues: [],
      contraindications: [],
    } as unknown as Exercise;
    const width = (value: number) =>
      act(() => {
        window.innerWidth = value;
        window.dispatchEvent(new Event('resize'));
      });
    width(390);
    render(<ExerciseDetailModal exercise={exercise} isOpen onClose={() => {}} />);
    const dialog = screen.getByRole('dialog');
    fireEvent.mouseDown(screen.getByRole('tab', { name: /history/i }));

    width(1200);

    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(screen.getByRole('tab', { name: /history/i })).toHaveAttribute('aria-selected', 'true');
    width(1024);
  });
});
