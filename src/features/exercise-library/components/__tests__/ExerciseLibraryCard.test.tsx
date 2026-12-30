import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseLibraryRecord } from '../../types';
import { ExerciseLibraryCard } from '../ExerciseLibraryCard';

vi.mock('react-i18next', async () => (await import('@/test/englishI18n')).reactI18nextMock);

vi.mock('../ExerciseLibraryMedia', () => ({
  ExerciseLibraryMedia: () => <div data-testid="card-media" />,
}));

function buildCardExercise(overrides: Partial<ExerciseLibraryRecord> = {}): ExerciseLibraryRecord {
  return {
    id: 'wger:73',
    source: 'wger',
    sourceId: 73,
    sourceUuid: 'uuid-73',
    slug: 'bench-press-73',
    name: 'Bench Press',
    description: 'Press with control.',
    category: { id: 'strength', name: 'Strength', slug: 'strength' },
    primaryMuscles: ['Chest'],
    secondaryMuscles: ['Triceps'],
    equipment: ['Barbell'],
    imageUrl: null,
    imageUrls: [],
    licenseInfo: null,
    aliases: [],
    localizedContent: {},
    searchText: 'bench press strength chest triceps barbell',
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
    ...overrides,
  };
}

describe('ExerciseLibraryCard 3D discovery badge', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('hides the 3D badge when the 3D feature flag is off', () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'false');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.com/3d');

    render(<ExerciseLibraryCard exercise={buildCardExercise()} onSelect={vi.fn()} index={0} />);

    expect(screen.queryByTestId('exercise-card-3d-badge')).toBeNull();
  });

  it('shows the 3D badge only for mapped exercises when the 3D feature is enabled', () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.com/3d');

    const { rerender } = render(
      <ExerciseLibraryCard exercise={buildCardExercise()} onSelect={vi.fn()} index={0} />
    );
    expect(screen.getByTestId('exercise-card-3d-badge')).toHaveTextContent('3D');

    rerender(
      <ExerciseLibraryCard
        exercise={buildCardExercise({ id: 'wger:999999', slug: 'unmapped-lift' })}
        onSelect={vi.fn()}
        index={0}
      />
    );
    expect(screen.queryByTestId('exercise-card-3d-badge')).toBeNull();
  });
});

describe('ExerciseLibraryCard right-click menu', () => {
  it('opens the exercise, saves it as a favorite or copies its name', () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const onSelect = vi.fn();
    render(<ExerciseLibraryCard exercise={buildCardExercise()} onSelect={onSelect} index={0} />);
    const card = screen.getByRole('button', { name: /Bench Press/ });
    const choose = (name: string) => {
      fireEvent.contextMenu(card);
      fireEvent.click(screen.getByRole('menuitem', { name }));
    };

    choose('Open');
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'wger:73' }), card);
    choose('Copy name');
    expect(writeText).toHaveBeenCalledWith('Bench Press');
    choose('Add to favorites');
    fireEvent.contextMenu(card);
    expect(screen.getByRole('menuitem', { name: 'Remove from favorites' })).toBeInTheDocument();
  });
});

describe('ExerciseLibraryCard list row', () => {
  it('keeps opening and favorites, without the tile text', () => {
    const onSelect = vi.fn();
    render(<ExerciseLibraryCard exercise={buildCardExercise()} onSelect={onSelect} index={0} layout="list" />);

    expect(screen.queryByText('Open details')).toBeNull();
    expect(screen.getByRole('button', { name: /favorites$/ })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Bench Press'));
    expect(onSelect).toHaveBeenCalled();
  });
});
