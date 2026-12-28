import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ExerciseLibraryStatus } from '../ExerciseLibraryStatus';

const mocks = vi.hoisted(() => ({
  useLibrary: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('react-i18next', async () => (await import('@/test/englishI18n')).reactI18nextMock);
vi.mock('../../useExerciseLibrary', () => ({ useExerciseLibrary: mocks.useLibrary }));

it('initializes diagnostics on expansion and refreshes the catalog in place', async () => {
  const library = {
    source: 'snapshot',
    isStale: true,
    syncStatus: 'error',
    lastSyncedAt: null,
    error: 'HTTP 500',
    refresh: mocks.refresh,
  };
  mocks.useLibrary.mockReturnValue(library);
  mocks.refresh.mockImplementationOnce(async () => {
    Object.assign(library, {
      source: 'live',
      isStale: false,
      syncStatus: 'ready',
      error: null,
    });
    return library;
  });

  render(<ExerciseLibraryStatus />);
  const details = screen.getByTestId<HTMLDetailsElement>('exercise-library-status');
  expect(details.open).toBe(false);
  expect(mocks.useLibrary).not.toHaveBeenCalled();

  details.open = true;
  fireEvent(details, new Event('toggle'));
  expect(mocks.useLibrary).toHaveBeenCalledWith({ loadOnMount: 'if-needed' });
  expect(screen.getByText('Built-in catalog')).toBeVisible();
  expect(screen.getByText(/answered with an error \(HTTP 500\)/i)).toBeVisible();

  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Refresh catalog' })));
  expect(mocks.refresh).toHaveBeenCalledWith(true);
  expect(screen.getByText('wger catalog')).toBeVisible();
  expect(screen.queryByText(/answered with an error/i)).not.toBeInTheDocument();
});
