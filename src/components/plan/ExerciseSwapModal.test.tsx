import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Equipment, Exercise, ExercisePrescription, MovementPattern, MuscleGroup } from '@/types/fitness';
import { ExerciseSwapModal } from './ExerciseSwapModal';

const mocks = vi.hoisted(() => ({
  database: { exercises: [] as unknown[], isLoading: false, error: null as string | null },
  language: 'en',
}));

vi.mock('react-i18next', async () => {
  const helper = await import('@/test/englishI18n');
  return {
    ...helper.reactI18nextMock,
    useTranslation: () => ({ t: helper.englishT, i18n: { language: mocks.language } }),
  };
});
vi.mock('@/lib/exerciseRepository', () => ({ useExerciseDatabase: () => mocks.database }));
vi.mock('@/stores/customExerciseStore', () => ({
  useCustomExerciseStore: (selector: (state: unknown) => unknown) => selector({ customExercises: [] }),
}));

let nextId = 0;
function exercise(name: string, overrides: Partial<Exercise> = {}): Exercise {
  nextId += 1;
  return {
    id: `ex-${nextId}`,
    name,
    primaryMuscles: ['chest'] as MuscleGroup[],
    secondaryMuscles: [],
    equipment: ['dumbbells'] as Equipment[],
    patterns: ['horizontal_push'] as MovementPattern[],
    contraindications: [],
    cues: [],
    ...overrides,
  };
}

const bench = exercise('Barbell Bench Press', { equipment: ['barbell', 'bench'] });
const prescription = { exercise: bench } as ExercisePrescription;

function renderModal(props: Partial<React.ComponentProps<typeof ExerciseSwapModal>> = {}) {
  const handlers = { onClose: vi.fn(), onSwap: vi.fn() };
  render(
    <ExerciseSwapModal isOpen currentExercise={prescription} {...handlers} {...props} />
  );
  return handlers;
}

/** The exercise rows only: every dialog button except its own controls. */
const CONTROL_BUTTONS = /^(Close|Cancel|Swap Exercise|Browse all alternatives|Show best only)$/;
const rows = () =>
  within(screen.getByRole('dialog'))
    .getAllByRole('button')
    .map((button) => button.textContent ?? '')
    .filter((text) => !CONTROL_BUTTONS.test(text.trim()));

describe('ExerciseSwapModal', () => {
  beforeEach(() => {
    mocks.language = 'en';
    mocks.database = {
      exercises: Array.from({ length: 12 }, (_, i) => exercise(`Press ${String(i).padStart(2, '0')}`)),
      isLoading: false,
      error: null,
    };
  });

  it('shows the six best alternatives first, then all of them on request', () => {
    renderModal();

    expect(screen.getByText('Best alternatives')).toBeInTheDocument();
    expect(rows()).toHaveLength(6);

    fireEvent.click(screen.getByRole('button', { name: 'Browse all alternatives' }));
    expect(rows()).toHaveLength(12);

    fireEvent.click(screen.getByRole('button', { name: 'Show best only' }));
    expect(rows()).toHaveLength(6);
  });

  it('offers no "Browse all" when there is nothing more to show', () => {
    mocks.database.exercises = mocks.database.exercises.slice(0, 4);
    renderModal();

    expect(rows()).toHaveLength(4);
    expect(screen.queryByRole('button', { name: 'Browse all alternatives' })).not.toBeInTheDocument();
  });

  it('puts the best match first even when it is last in the database', () => {
    const best = exercise('Incline Barbell Press', { equipment: ['barbell', 'bench'] });
    mocks.database.exercises = [...mocks.database.exercises, best];
    renderModal();

    expect(rows()[0]).toContain('Incline Barbell Press');
  });

  it('only offers exercises the user has equipment for', () => {
    mocks.database.exercises = [
      exercise('Press Dumbbell', { equipment: ['dumbbells'] }),
      exercise('Press Cable', { equipment: ['cables'] }),
      exercise('Press Bodyweight', { equipment: ['bodyweight'] }),
    ];
    renderModal({ allowedEquipment: ['dumbbells'] });

    const names = rows().join(' ');
    expect(names).toContain('Press Dumbbell');
    expect(names).toContain('Press Bodyweight'); // bodyweight is always available
    expect(names).not.toContain('Press Cable');
  });

  it('search can reach beyond the same muscle and pattern', () => {
    mocks.database.exercises = [
      exercise('Press Dumbbell'),
      exercise('Goblet Squat 1', { primaryMuscles: ['quads'], patterns: ['squat'] }),
    ];
    renderModal();
    expect(screen.queryByText(/Goblet Squat/)).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Search exercises...'), { target: { value: 'squat' } });

    expect(screen.getByText('Search results')).toBeInTheDocument();
    expect(screen.getByText('Goblet Squat 1')).toBeInTheDocument();
  });

  it('says so when nothing matches', () => {
    renderModal();

    fireEvent.change(screen.getByPlaceholderText('Search exercises...'), { target: { value: 'zzzzzz' } });

    expect(screen.getByText('No matching exercises found')).toBeInTheDocument();
  });

  it('shows a loading message, not "no matches", while the list is still loading', () => {
    mocks.database = { exercises: [], isLoading: true, error: null };
    renderModal();

    expect(screen.getByRole('status')).toHaveTextContent('Loading exercises...');
    expect(screen.queryByText('No matching exercises found')).not.toBeInTheDocument();
  });

  it('shows an error message when the list could not load', () => {
    mocks.database = { exercises: [], isLoading: false, error: 'offline' };
    renderModal();

    expect(screen.getByRole('alert')).toHaveTextContent(/could not load the exercise list/i);
  });

  it('still shows what it has when a refresh error happens with a list already loaded', () => {
    mocks.database.error = 'refresh failed';
    renderModal();

    expect(rows()).toHaveLength(6);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows translated names when available', () => {
    mocks.language = 'es';
    mocks.database.exercises = [exercise('Press Dumbbell 1', { localizedNames: { es: 'Press con mancuernas 1' } })];
    renderModal();

    expect(screen.getByText('Press con mancuernas 1')).toBeInTheDocument();
    expect(screen.queryByText('Press Dumbbell 1')).not.toBeInTheDocument();
  });

  it('swaps the chosen exercise and closes', () => {
    const { onSwap, onClose } = renderModal();
    const swap = screen.getByRole('button', { name: /^Swap Exercise$/ });
    expect(swap).toBeDisabled();

    fireEvent.click(screen.getByText('Press 03'));
    fireEvent.click(swap);

    expect(onSwap).toHaveBeenCalledWith(expect.objectContaining({ name: 'Press 03' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('forgets the search and the selection when it is cancelled', () => {
    const { onClose } = renderModal();
    fireEvent.change(screen.getByPlaceholderText('Search exercises...'), { target: { value: 'press 0' } });
    fireEvent.click(screen.getByText('Press 03'));

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByPlaceholderText('Search exercises...')).toHaveValue('');
    expect(screen.getByRole('button', { name: /^Swap Exercise$/ })).toBeDisabled();
  });
});
