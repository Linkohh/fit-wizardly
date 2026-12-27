import en from '@/locales/en.json';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { Exercise3DAvailability } from '@/features/exercise-3d';
import { resetExercise3DNoticeForTests } from '@/features/exercise-3d/noticeConsent';
import { ExerciseInstructions } from '../ExerciseInstructions';
import { ExerciseLibraryDetailModal } from '../ExerciseLibraryDetailModal';
import type { ExerciseLibraryRecord } from '../../types';

const mocks = vi.hoisted(() => ({
  viewportTier: 'desktop' as 'phone' | 'tablet' | 'desktop',
  language: 'en',
  isFavorite: vi.fn(() => false),
  toggleFavorite: vi.fn(),
  selection: vi.fn(),
  trackView: vi.fn(),
  availability3d: {
    status: 'unavailable',
    motion: null,
    baseUrl: null,
  } as Exercise3DAvailability,
  viewerShouldFail: false,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string>) => {
      const labels: Record<string, string> = en.exerciseGuide;
      const template = labels[key.replace(/^exerciseGuide\./, '')] ?? key;
      return params?.muscle ? template.replace('{{muscle}}', params.muscle) : template;
    },
    i18n: {
      language: mocks.language,
    },
  }),
}));

vi.mock('@/hooks/use-mobile', () => ({
  useViewportTier: () => mocks.viewportTier,
}));

vi.mock('@/hooks/useUserPreferences', () => ({
  usePreferencesStore: () => ({
    isFavorite: mocks.isFavorite,
    toggleFavorite: mocks.toggleFavorite,
  }),
}));

vi.mock('@/hooks/useExerciseInteraction', () => ({
  useTrackExerciseView: mocks.trackView,
}));

vi.mock('@/hooks/useHaptics', () => ({
  useHaptics: () => ({
    selection: mocks.selection,
  }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogContent: ({
    children,
    className,
    ...props
  }: {
    children: ReactNode;
    className?: string;
  }) => (
    <section data-testid="dialog-content" className={className} {...props}>
      {children}
    </section>
  ),
  DialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerContent: ({
    children,
    className,
    ...props
  }: {
    children: ReactNode;
    className?: string;
  }) => (
    <section data-testid="drawer-content" className={className} {...props}>
      {children}
    </section>
  ),
  DrawerTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/sheet', () => ({
  Sheet: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SheetContent: ({
    children,
    className,
    ...props
  }: {
    children: ReactNode;
    className?: string;
  }) => (
    <section data-testid="sheet-content" className={className} {...props}>
      {children}
    </section>
  ),
  SheetTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SheetDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('../ExerciseLibraryMedia', () => ({
  ExerciseLibraryMedia: ({ exercise }: { exercise: ExerciseLibraryRecord }) => (
    <div data-testid="exercise-library-media">{exercise.name}</div>
  ),
}));

vi.mock('@/features/exercise-3d', async () => {
  const actual = await vi.importActual<typeof import('@/features/exercise-3d')>(
    '@/features/exercise-3d'
  );
  return {
    ...actual,
    useExercise3D: () => mocks.availability3d,
  };
});

vi.mock('@/features/exercise-3d/components/Exercise3DViewer', () => ({
  default: ({
    exerciseName,
    initialMuscleIndex,
    onUnavailable,
  }: {
    exerciseName: string;
    initialMuscleIndex?: number;
    onUnavailable: () => void;
  }) => {
    if (mocks.viewerShouldFail) {
      queueMicrotask(onUnavailable);
    }
    return (
      <div data-testid="mock-3d-viewer" data-muscle-index={initialMuscleIndex ?? 0}>
        {exerciseName} 3D
      </div>
    );
  },
}));

function buildExercise(overrides: Partial<ExerciseLibraryRecord> = {}): ExerciseLibraryRecord {
  return {
    id: 'wger:1',
    source: 'wger',
    sourceId: 1,
    sourceUuid: 'uuid-1',
    slug: 'push-up-1',
    name: 'Push-Up',
    description: 'A classic bodyweight press.',
    category: {
      id: 'strength',
      name: 'Strength',
      slug: 'strength',
    },
    primaryMuscles: ['Chest'],
    secondaryMuscles: ['Triceps'],
    equipment: ['Bodyweight'],
    imageUrl: null,
    imageUrls: [],
    licenseInfo: null,
    aliases: [],
    localizedContent: {},
    searchText: 'push-up strength chest triceps bodyweight',
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
    ...overrides,
  };
}

describe('ExerciseLibraryDetailModal', () => {
  beforeEach(() => {
    mocks.viewportTier = 'desktop';
    mocks.language = 'en';
    mocks.isFavorite.mockReturnValue(false);
    mocks.availability3d = { status: 'unavailable', motion: null, baseUrl: null };
    mocks.viewerShouldFail = false;
    resetExercise3DNoticeForTests();
    vi.clearAllMocks();
  });

  it('renders the phone drawer surface with safe-area sizing and an explicit close button', () => {
    mocks.viewportTier = 'phone';

    render(
      <ExerciseLibraryDetailModal
        exercise={buildExercise()}
        relatedExercises={[]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );

    const drawer = screen.getByTestId('drawer-content');
    expect(drawer).toHaveAttribute('data-surface', 'phone');
    expect(drawer.className).toContain('h-[100svh]');
    expect(drawer.className).toContain('supports-[height:100dvh]:h-[100dvh]');
    expect(screen.getByRole('button', { name: /close exercise details/i })).toBeInTheDocument();
  });

  it('renders the tablet sheet surface for medium-width touch layouts', () => {
    mocks.viewportTier = 'tablet';

    render(
      <ExerciseLibraryDetailModal
        exercise={buildExercise()}
        relatedExercises={[]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );

    const sheet = screen.getByTestId('sheet-content');
    expect(sheet).toHaveAttribute('data-surface', 'tablet');
    expect(sheet.className).toContain('sm:w-[min(92vw,54rem)]');
    expect(sheet.className).toContain('supports-[height:100dvh]:h-[100dvh]');
  });

  it('renders the desktop dialog surface for large viewports', () => {
    render(
      <ExerciseLibraryDetailModal
        exercise={buildExercise()}
        relatedExercises={[]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );

    const dialog = screen.getByTestId('dialog-content');
    expect(dialog).toHaveAttribute('data-surface', 'desktop');
    expect(dialog.className).toContain('h-[min(90svh,56rem)]');
    expect(dialog.className).toContain('max-w-6xl');
  });

  it('renders localized titles and aliases from the display resolver', () => {
    mocks.language = 'es';

    render(
      <ExerciseLibraryDetailModal
        exercise={buildExercise({
          aliases: ['Chair steps'],
          localizedContent: {
            es: {
              name: 'Flexion',
              description: 'Presiona con control.',
              aliases: ['Lagartija', 'Flexion'],
            },
          },
        })}
        relatedExercises={[
          buildExercise({
            id: 'wger:2',
            slug: 'incline-push-up-2',
            name: 'Incline Push-Up',
            localizedContent: {
              es: {
                name: 'Flexion inclinada',
                description: 'Variante inclinada.',
                aliases: [],
              },
            },
          }),
        ]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: 'Flexion' })).toBeInTheDocument();
    expect(screen.getAllByText('Presiona con control.').length).toBeGreaterThan(0);
    expect(screen.getByText('Also known as')).toBeInTheDocument();
    expect(screen.getByText('Lagartija')).toBeInTheDocument();
    expect(screen.getByText('Flexion inclinada')).toBeInTheDocument();
  });

  it('updates visible exercise copy when the app language changes without refetching', () => {
    const exercise = buildExercise({
      localizedContent: {
        es: {
          name: 'Flexion',
          description: 'Presiona con control.',
          aliases: [],
        },
      },
    });

    const { rerender } = render(
      <ExerciseLibraryDetailModal
        exercise={exercise}
        relatedExercises={[]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: 'Push-Up' })).toBeInTheDocument();

    mocks.language = 'es';

    rerender(
      <ExerciseLibraryDetailModal
        exercise={exercise}
        relatedExercises={[]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: 'Flexion' })).toBeInTheDocument();
    expect(screen.getAllByText('Presiona con control.').length).toBeGreaterThan(0);
  });

  it('hides the 3D tab when 3D availability is unavailable', () => {
    render(
      <ExerciseLibraryDetailModal
        exercise={buildExercise()}
        relatedExercises={[]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );

    expect(screen.queryByRole('group', { name: 'Exercise visual mode' })).toBeNull();
    expect(screen.getByTestId('exercise-library-media')).toBeInTheDocument();
  });

  it('shows the 3D tab when ready and falls back to static media on viewer load failure', async () => {
    mocks.availability3d = {
      status: 'ready',
      baseUrl: 'https://assets.example.com/3d',
      motion: {
        id: 'push-up',
        name: 'Push Up',
        muscles: [{ name: 'Chest', share: 1 }],
        mistakes: [],
        frames: 90,
        fps: 30,
      },
    };

    const { rerender } = render(
      <ExerciseLibraryDetailModal
        exercise={buildExercise()}
        relatedExercises={[]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );

    const modeGroup = screen.getByRole('group', { name: 'Exercise visual mode' });
    expect(modeGroup).toBeInTheDocument();

    // Nothing about sources or downloads until 3D is chosen.
    expect(screen.queryByText(/receives your IP address/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '3D' }));
    expect(screen.getByText(/receives your IP address/i)).toBeInTheDocument();
    expect(screen.queryByTestId('mock-3d-viewer')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show 3D guide' }));
    expect(await screen.findByTestId('mock-3d-viewer')).toHaveTextContent('Push-Up 3D');
    expect(screen.queryByText(/Mustafa Cihat Aykaş/i)).toBeNull();
    expect(screen.queryByText('Details')).toBeNull();

    mocks.viewerShouldFail = true;
    rerender(
      <ExerciseLibraryDetailModal
        exercise={buildExercise({ id: 'wger:1551', slug: 'push-up-1551' })}
        relatedExercises={[]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '3D' }));
    await waitFor(() => {
      expect(screen.queryByRole('group', { name: 'Exercise visual mode' })).toBeNull();
      expect(screen.getByTestId('exercise-library-media')).toBeInTheDocument();
    });
  });

  it('opens the 3D tab and isolates the tapped muscle badge under Muscles worked', async () => {
    mocks.availability3d = {
      status: 'ready',
      baseUrl: 'https://assets.example.com/3d',
      motion: {
        id: 'push-up',
        name: 'Push Up',
        muscles: [
          { name: 'Chest', share: 1 },
          { name: 'Triceps', share: 0.7 },
        ],
        mistakes: [],
        frames: 90,
        fps: 30,
      },
    };

    render(
      <ExerciseLibraryDetailModal
        exercise={buildExercise({
          primaryMuscles: ['Pectorals'],
          secondaryMuscles: ['Triceps brachii', 'Serratus'],
        })}
        relatedExercises={[]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );

    const tricepsButton = screen.getByRole('button', { name: 'Show Triceps brachii in 3D' });
    fireEvent.click(tricepsButton);

    fireEvent.click(screen.getByRole('button', { name: 'Show 3D guide' }));
    const viewer = await screen.findByTestId('mock-3d-viewer');
    expect(viewer).toHaveAttribute('data-muscle-index', '2');
    expect(tricepsButton).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps the open 3D view on its surface when a foldable or rotation changes the width', async () => {
    mocks.viewportTier = 'phone';
    mocks.availability3d = {
      status: 'ready',
      baseUrl: 'https://assets.example.com/3d',
      motion: { id: 'push-up', name: 'Push Up', muscles: [], mistakes: [], frames: 90, fps: 30 },
    };
    const modal = () => (
      <ExerciseLibraryDetailModal
        exercise={buildExercise()}
        relatedExercises={[]}
        onClose={vi.fn()}
        onSelectRelated={vi.fn()}
      />
    );
    const { rerender } = render(modal());
    fireEvent.click(screen.getByRole('button', { name: '3D' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show 3D guide' }));
    await screen.findByTestId('mock-3d-viewer');

    mocks.viewportTier = 'desktop';
    rerender(modal());

    expect(screen.getByTestId('drawer-content')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '3D' })).toHaveAttribute('aria-pressed', 'true');
  });
});

it('uses the English lunge guide for a placeholder and restores translated text on language change', () => {
  const exercise = buildExercise({ id: 'wger:205', sourceId: 205, description: '.' });
  const { rerender } = render(
    <ExerciseInstructions exercise={exercise} locale="en-US" description="." />
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  expect(screen.getByText(/dumbbell at each side/)).toBeVisible();
  expect(screen.queryByText('Full instructions')).toBeNull();
  rerender(
    <ExerciseInstructions exercise={exercise} locale="es" description="Alterna las piernas." />
  );
  expect(screen.getByText('Alterna las piernas.')).toBeVisible();
  expect(screen.queryByText(/dumbbell at each side/)).toBeNull();
});

it('keeps the full source behind the short English guide', () => {
  const exercise = buildExercise({ id: 'wger:718', sourceId: 718 });
  render(
    <ExerciseInstructions
      exercise={exercise}
      locale="en"
      description="Original wall squat instructions."
    />
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  const source = screen.getByText('Original wall squat instructions.');
  expect(source).not.toBeVisible();
  screen.getByText('Full instructions').click();
  expect(source).toBeVisible();
});
