import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePreferencesStore } from '@/stores/preferencesStore';
import { ExerciseLibraryPage } from '../ExerciseLibraryPage';
import type { ExerciseLibraryRecord } from '../../types';

const indexSpy = vi.hoisted(() => vi.fn());

vi.mock('../../recordSearch', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../recordSearch')>();
  return {
    ...actual,
    getRecordSearchIndex: (records: Parameters<typeof actual.getRecordSearchIndex>[0]) => {
      indexSpy(records);
      return actual.getRecordSearchIndex(records);
    },
  };
});

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  liveSearch: vi.fn(),
  wizardSelections: { targetMuscles: [] as string[], equipment: [] as string[] },
  addCustomExercise: vi.fn(),
  libraryState: {
    records: [] as ExerciseLibraryRecord[],
    source: 'snapshot',
    isStale: true,
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
    syncStatus: 'ready',
    error: null as string | null,
  },
}));

vi.mock('react-i18next', async () => (await import('@/test/englishI18n')).reactI18nextMock);

vi.mock('../../searchCache', () => ({
  cachedExerciseSearch: mocks.liveSearch,
}));

function buildExercise(overrides: Partial<ExerciseLibraryRecord> = {}): ExerciseLibraryRecord {
  return {
    id: 'wger:1',
    source: 'wger',
    sourceId: 1,
    sourceUuid: 'uuid-1',
    slug: 'bench-press-1',
    name: 'Bench Press',
    description: 'Press with control.',
    category: {
      id: 'strength',
      name: 'Strength',
      slug: 'strength',
    },
    primaryMuscles: ['Chest'],
    secondaryMuscles: ['Triceps'],
    equipment: ['Barbell'],
    imageUrl: 'https://cdn.example.com/bench.jpg',
    imageUrls: ['https://cdn.example.com/bench.jpg'],
    licenseInfo: null,
    aliases: [],
    localizedContent: {},
    searchText: 'bench press strength chest triceps barbell',
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
    ...overrides,
  };
}

const catalogRecord = buildExercise({
  aliases: ['Chair steps'],
  localizedContent: {
    es: {
      name: 'Press de banca',
      description: 'Presiona con control.',
      aliases: ['Empuje con barra'],
    },
  },
  searchText:
    'bench press strength chest triceps barbell chair steps press de banca empuje con barra',
});

vi.mock('../../useExerciseLibrary', () => ({
  useExerciseLibrary: () => ({
    ...mocks.libraryState,
    refresh: mocks.refresh,
  }),
}));

vi.mock('@/stores/wizardStore', () => ({
  useWizardStore: (selector: (state: unknown) => unknown) =>
    selector({ selections: mocks.wizardSelections }),
}));

vi.mock('@/stores/customExerciseStore', () => ({
  useCustomExerciseStore: (selector: (state: unknown) => unknown) =>
    selector({
      customExercises: [
        {
          id: 'custom_row',
          name: 'Custom Row',
          primaryMuscles: ['upper_back'],
          secondaryMuscles: ['biceps'],
          equipment: ['dumbbells'],
          patterns: ['horizontal_pull'],
          contraindications: [],
          cues: ['Keep the chest proud'],
          description: 'Saved locally.',
          category: 'strength',
          difficulty: 'Intermediate',
        },
      ],
      addCustomExercise: mocks.addCustomExercise,
    }),
}));

vi.mock('../ExerciseLibraryCard', () => ({
  ExerciseLibraryCard: ({
    exercise,
    layout,
  }: {
    exercise: ExerciseLibraryRecord;
    layout?: string;
  }) => <div data-layout={layout}>{exercise.name}</div>,
}));

vi.mock('../ExerciseLibraryDetailModal', () => ({
  ExerciseLibraryDetailModal: () => null,
}));

describe('ExerciseLibraryPage', () => {
  beforeEach(() => {
    mocks.libraryState.records = [catalogRecord];
    mocks.libraryState.source = 'snapshot';
    mocks.libraryState.isStale = true;
    mocks.libraryState.lastSyncedAt = '2025-01-03T00:00:00.000Z';
    mocks.libraryState.syncStatus = 'ready';
    mocks.libraryState.error = null;
    mocks.refresh.mockReset();
    mocks.addCustomExercise.mockReset();
    mocks.wizardSelections = { targetMuscles: [], equipment: [] };
    mocks.liveSearch.mockReset();
    mocks.liveSearch.mockResolvedValue([]);
    indexSpy.mockClear();
    usePreferencesStore.setState({ favorites: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps custom exercises separate from catalog counts without showing diagnostics', () => {
    render(<ExerciseLibraryPage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Exercise library' })).toBeInTheDocument();
    expect(screen.queryByText('Exercise library status')).not.toBeInTheDocument();
    expect(screen.queryByText(/couldn’t update the library/i)).not.toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 1 exercises')).toBeInTheDocument();
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
    expect(screen.getByText('My exercises')).toBeInTheDocument();
    expect(screen.getByText('Custom Row')).toBeInTheDocument();
  });

  it('filters the catalog with search while leaving matching custom exercises visible in their own section', () => {
    render(<ExerciseLibraryPage />);

    fireEvent.change(
      screen.getByPlaceholderText(/Search exercises or muscles/i),
      {
        target: {
          value: 'row',
        },
      }
    );

    expect(screen.getByText('Showing 0 of 0 exercises')).toBeInTheDocument();
    expect(screen.getByText('No exercises matched')).toBeInTheDocument();
    expect(screen.getByText('Custom Row')).toBeInTheDocument();
  });

  it('matches catalog exercises by alias search text', () => {
    render(<ExerciseLibraryPage />);

    fireEvent.change(
      screen.getByPlaceholderText(/Search exercises or muscles/i),
      {
        target: {
          value: 'chair steps',
        },
      }
    );

    expect(screen.getByText('Showing 1 of 1 exercises')).toBeInTheDocument();
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
  });

  it('downgrades live refresh errors when local catalog records remain available', () => {
    mocks.libraryState.error = 'Load failed';
    mocks.libraryState.syncStatus = 'error';

    render(<ExerciseLibraryPage />);

    expect(screen.queryByText('Catalog refresh issue')).not.toBeInTheDocument();
    expect(screen.getByText(/showing saved exercises. couldn’t update the library/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
  });

  function manyRecords(count: number) {
    return Array.from({ length: count }, (_, index) =>
      buildExercise({
        id: `wger:${index + 1}`,
        sourceId: index + 1,
        name: `Exercise ${String(index + 1).padStart(2, '0')}`,
        searchText: `exercise ${index + 1} strength chest barbell`,
      })
    );
  }

  const shownNames = () =>
    screen
      .getAllByText(/^Exercise \d\d$/)
      // The favorites strip repeats saved exercises above the list; this reads the list.
      .filter((element) => !element.closest('[aria-labelledby="favorites-heading"]'))
      .map((element) => element.textContent);

  it('has a single search box, with category tucked behind "More filters"', () => {
    render(<ExerciseLibraryPage />);

    expect(screen.getAllByRole('textbox', { name: /search exercise library/i })).toHaveLength(1);
    expect(screen.queryByRole('combobox', { name: /filter by category/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'More filters' }));

    expect(screen.getByRole('combobox', { name: /filter by category/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fewer filters' })).toBeInTheDocument();
  });

  it('switches between a grid and a compact list, and remembers the choice', () => {
    localStorage.removeItem('fitwizard-exercise-view');
    const first = render(<ExerciseLibraryPage />);
    expect(screen.getByRole('button', { name: 'Grid view' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Bench Press')).toHaveAttribute('data-layout', 'grid');

    fireEvent.click(screen.getByRole('button', { name: 'List view' }));
    expect(screen.getByText('Bench Press')).toHaveAttribute('data-layout', 'list');

    first.unmount();
    render(<ExerciseLibraryPage />);
    expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true');
    localStorage.removeItem('fitwizard-exercise-view');
  });

  it('starts with a short first page and adds more on request', () => {
    mocks.libraryState.records = manyRecords(30);
    render(<ExerciseLibraryPage />);

    expect(screen.getByText('Showing 12 of 30 exercises')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show more exercises' }));
    expect(screen.getByText('Showing 24 of 30 exercises')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show more exercises' }));
    expect(screen.getByText('Showing 30 of 30 exercises')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show more exercises' })).not.toBeInTheDocument();
  });

  it('puts favorites first, and the Favorites chip shows only favorites', () => {
    mocks.libraryState.records = manyRecords(20);
    usePreferencesStore.setState({ favorites: ['wger:15'] });
    render(<ExerciseLibraryPage />);

    expect(shownNames()[0]).toBe('Exercise 15');
    expect(shownNames()[1]).toBe('Exercise 01');

    fireEvent.click(screen.getByRole('button', { name: 'Favorites' }));
    expect(screen.getByRole('button', { name: 'Favorites' })).toHaveAttribute('aria-pressed', 'true');
    expect(shownNames()).toEqual(['Exercise 15']);
    expect(screen.getByText('Showing 1 of 1 exercises')).toBeInTheDocument();
  });

  it('explains an empty favorites list instead of a generic "no matches"', () => {
    render(<ExerciseLibraryPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Favorites' }));

    expect(screen.getByText('No favorites yet')).toBeInTheDocument();
    expect(screen.getByText(/tap the heart/i)).toBeInTheDocument();
  });

  it('shows Clear only while a filter is active, and clear resets everything', () => {
    render(<ExerciseLibraryPage />);
    expect(screen.queryByRole('button', { name: /clear exercise library filters/i })).not.toBeInTheDocument();

    const search = screen.getByRole('textbox', { name: /search exercise library/i });
    fireEvent.change(search, { target: { value: 'bench' } });
    fireEvent.click(screen.getByRole('button', { name: 'Favorites' }));
    fireEvent.click(screen.getByRole('button', { name: /clear exercise library filters/i }));

    expect(search).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Favorites' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: /clear exercise library filters/i })).not.toBeInTheDocument();
  });

  it('keeps focus in the search box while typing', () => {
    render(<ExerciseLibraryPage />);
    const search = screen.getByRole('textbox', { name: /search exercise library/i });

    search.focus();
    fireEvent.change(search, { target: { value: 'ben' } });
    fireEvent.change(search, { target: { value: 'benc' } });

    expect(search).toHaveFocus();
  });

  it('adds quiet online suggestions after a pause, without duplicating library names', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    mocks.liveSearch.mockResolvedValue([
      { id: 'wger-1', name: 'Cable Row', targetMuscles: ['Back'], equipment: ['Cable'], source: 'wger' },
      { id: 'wger-2', name: 'Custom Row', targetMuscles: ['Back'], equipment: [], source: 'wger' },
    ]);
    render(<ExerciseLibraryPage />);

    fireEvent.change(screen.getByRole('textbox', { name: /search exercise library/i }), {
      target: { value: 'row' },
    });
    expect(mocks.liveSearch).not.toHaveBeenCalled(); // still typing: no request yet
    expect(screen.queryByText('Also found online')).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(450);
    });

    expect(mocks.liveSearch).toHaveBeenCalledWith('row');
    const online = screen.getByRole('region', { name: 'Also found online' });
    expect(within(online).getByText('Cable Row')).toBeInTheDocument();
    // "Custom Row" is already in the user's own exercises, so it is not repeated here.
    expect(within(online).queryByText('Custom Row')).not.toBeInTheDocument();
  });

  it('does not go online when the library already has plenty of matches', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    mocks.libraryState.records = manyRecords(8);
    render(<ExerciseLibraryPage />);

    fireEvent.change(screen.getByRole('textbox', { name: /search exercise library/i }), {
      target: { value: 'exercise' },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(mocks.liveSearch).not.toHaveBeenCalled();
  });

  it('counts custom exercises toward the five local matches', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    mocks.libraryState.records = manyRecords(4).map((record, index) => ({
      ...record,
      name: `Row ${index}`,
      searchText: `row ${index}`,
    }));
    render(<ExerciseLibraryPage />);

    fireEvent.change(screen.getByRole('textbox', { name: /search exercise library/i }), {
      target: { value: 'row' },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(screen.getByText('Custom Row')).toBeInTheDocument();
    expect(mocks.liveSearch).not.toHaveBeenCalled();
  });

  it('does not go online alongside other filters', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<ExerciseLibraryPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Favorites' }));
    fireEvent.change(screen.getByRole('textbox', { name: /search exercise library/i }), {
      target: { value: 'zzzz' },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(mocks.liveSearch).not.toHaveBeenCalled();
  });

  it('offers "Fits my setup" only once the user chose muscles or gear in the wizard', () => {
    // Fresh wizard: equipment is preset to bodyweight, which nobody picked.
    mocks.wizardSelections = { targetMuscles: [], equipment: ['bodyweight'] };
    const { unmount } = render(<ExerciseLibraryPage />);
    expect(screen.queryByRole('button', { name: 'Fits my setup' })).not.toBeInTheDocument();
    unmount();

    mocks.wizardSelections = { targetMuscles: ['chest'], equipment: ['bodyweight'] };
    render(<ExerciseLibraryPage />);
    expect(screen.getByRole('button', { name: 'Fits my setup' })).toBeInTheDocument();
  });

  it('the "Fits my setup" chip narrows the list and floats matching exercises up front', () => {
    mocks.libraryState.records = [
      buildExercise({ id: 'wger:1', name: 'Exercise 01', searchText: 'exercise 01 back cable' }),
      buildExercise({ id: 'wger:2', name: 'Exercise 02', searchText: 'exercise 02 chest barbell' }),
    ];
    mocks.wizardSelections = { targetMuscles: ['chest'], equipment: [] };
    render(<ExerciseLibraryPage />);

    expect(shownNames()).toEqual(['Exercise 02', 'Exercise 01']); // setup match first
    fireEvent.click(screen.getByRole('button', { name: 'Fits my setup' }));
    expect(shownNames()).toEqual(['Exercise 02']);
  });

  it('starts connecting to the photo host while open, and stops when it closes', () => {
    const { unmount } = render(<ExerciseLibraryPage />);
    const hint = () => document.head.querySelectorAll('link[rel="preconnect"][href="https://cdn.example.com"]');

    expect(hint()).toHaveLength(1);
    unmount();
    expect(hint()).toHaveLength(0);
  });

  it('adds no connection hint when no exercise has a photo', () => {
    mocks.libraryState.records = [buildExercise({ imageUrl: null, imageUrls: [] })];
    render(<ExerciseLibraryPage />);

    expect(document.head.querySelectorAll('link[rel="preconnect"]')).toHaveLength(0);
  });

  it('builds the search index in the background once the catalog is there, before anyone types', async () => {
    render(<ExerciseLibraryPage />);

    await vi.waitFor(() => expect(indexSpy).toHaveBeenCalledWith(mocks.libraryState.records));
  });

  it('builds no index for an empty catalog', async () => {
    mocks.libraryState.records = [];
    render(<ExerciseLibraryPage />);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(indexSpy).not.toHaveBeenCalled();
  });

  it('keeps the saved catalog visible through a failed retry and clears the notice after success', async () => {
    mocks.libraryState.error = 'HTTP 500';
    mocks.libraryState.syncStatus = 'error';
    const { rerender } = render(<ExerciseLibraryPage />);

    let finishRefresh: (state: null) => void = () => {};
    mocks.refresh.mockReturnValueOnce(new Promise<null>((resolve) => {
      finishRefresh = resolve;
    }));

    const retry = screen.getByRole('button', { name: 'Retry' });
    fireEvent.click(retry);
    mocks.libraryState.error = null;
    mocks.libraryState.syncStatus = 'refreshing';
    rerender(<ExerciseLibraryPage />);

    expect(screen.getByText(/while the library updates/i)).toBeInTheDocument();
    expect(retry).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
    fireEvent.click(retry);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).toHaveBeenCalledWith(true);

    await act(async () => {
      mocks.libraryState.error = 'HTTP 500';
      mocks.libraryState.syncStatus = 'error';
      finishRefresh(null);
      rerender(<ExerciseLibraryPage />);
    });
    expect(retry).toHaveAttribute('aria-disabled', 'false');
    expect(screen.getByText(/couldn’t update the library/i)).toBeInTheDocument();

    mocks.refresh.mockImplementationOnce(async () => {
      mocks.libraryState.error = null;
      mocks.libraryState.syncStatus = 'ready';
      return { source: 'live' };
    });
    retry.focus();
    await act(async () => fireEvent.click(retry));
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 1 exercises')).toHaveFocus();
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
  });

  it.each([
    ['Failed to fetch', /could not reach the exercise service/i],
    ['signal is aborted without reason', /took too long to answer/i],
    ['wger pagination completed with fewer records than expected', /came back incomplete/i],
    ['Live exercise catalog did not pass validation', /did not look right/i],
    ['something nobody planned for', /refresh did not finish/i],
  ])('explains "%s" when no catalog is available', (message, reason) => {
    mocks.libraryState.records = [];
    mocks.libraryState.error = message;
    mocks.libraryState.syncStatus = 'error';
    render(<ExerciseLibraryPage />);

    expect(screen.getByText(reason)).toBeInTheDocument();
    expect(screen.queryByText(message)).not.toBeInTheDocument();
  });

  it('with no catalog at all, shows the plain reason (not the raw error) on the page itself', () => {
    mocks.libraryState.records = [];
    mocks.libraryState.error = 'Failed to fetch';
    mocks.libraryState.syncStatus = 'error';
    render(<ExerciseLibraryPage />);

    expect(screen.getByText('Catalog refresh issue')).toBeInTheDocument();
    expect(screen.getAllByText(/could not reach the exercise service/i).length).toBeGreaterThan(0);
    expect(screen.queryByText('Failed to fetch')).not.toBeInTheDocument();
  });

  it('shows no failure line when nothing failed', () => {
    render(<ExerciseLibraryPage />);

    expect(screen.queryByText(/answered with an error/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/couldn’t update the library/i)).not.toBeInTheDocument();
  });

  describe('favorites strip', () => {
    const strip = () => screen.queryByRole('region', { name: 'Your favorites' });
    const searchFor = (value: string) =>
      fireEvent.change(screen.getByPlaceholderText(/Search exercises or muscles/i), { target: { value } });

    beforeEach(() => {
      vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
      vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.test/v2');
    });
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it('lists library, custom and 3D favorites newest first, and steps aside while searching', async () => {
      usePreferencesStore.setState({
        favorites: ['wger:1', 'custom_row', 'motion:barbell-curl', 'motion:not-a-movement', 'wger:999'],
      });
      render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });

      await screen.findByText('Barbell Curl', undefined, { timeout: 5000 });
      expect(within(strip()!).getAllByRole('listitem').map((item) => item.querySelector('span')!.textContent)).toEqual([
        'Barbell Curl',
        'Custom Row',
        'Bench Press',
      ]);

      searchFor('row');
      expect(strip()).not.toBeInTheDocument();
    });

    it('is absent with no favorites', () => {
      render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
      expect(strip()).not.toBeInTheDocument();
    });

    it('shows 3D favorites with the Favorites filter instead of claiming there are none', async () => {
      usePreferencesStore.setState({ favorites: ['motion:barbell-curl'] });
      render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
      fireEvent.click(screen.getByRole('button', { name: 'Favorites' }));

      await screen.findByText('Barbell Curl', undefined, { timeout: 5000 });
      expect(screen.queryByText('No favorites yet')).not.toBeInTheDocument();

      searchFor('zzz');
      expect(strip()).not.toBeInTheDocument();
    });

    it('hides 3D favorites when 3D is off', () => {
      vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'false');
      usePreferencesStore.setState({ favorites: ['motion:barbell-curl'] });
      render(<ExerciseLibraryPage />, { wrapper: MemoryRouter });
      expect(strip()).not.toBeInTheDocument();
    });
  });
});
