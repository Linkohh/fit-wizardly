import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import ExerciseCreditsPage from './ExerciseCredits';

vi.mock('@/features/exercise-library/useExerciseLibrary', () => ({
  useExerciseLibrary: () => ({
    records: [
      {
        id: 'wger:73',
        source: 'wger',
        sourceId: 73,
        name: 'Bench Press',
        localizedContent: {},
        licenseInfo: { author: 'Jane Lifter', shortName: 'CC-BY-SA 3', url: 'https://example.com/l' },
        imageUrl: null,
        imageUrls: [],
        lastSyncedAt: null,
      },
    ],
    syncStatus: 'ready',
  }),
}));

const renderPage = () => render(<ExerciseCreditsPage />, { wrapper: MemoryRouter });

describe('Exercise credits page', () => {
  it('credits the 3D models and demonstration videos', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Exercise credits' })).toBeInTheDocument();
    expect(screen.getByText(/Mustafa Cihat Aykaş/)).toBeInTheDocument();
    expect(screen.getByText(/devteamdrew/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'CrossFitOS' })).toBeInTheDocument();
  });

  it('shows the source, authors and license of a chosen exercise', () => {
    renderPage();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'bench' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bench Press' }));
    expect(screen.getByText('Jane Lifter')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'CC-BY-SA 3' })).toBeInTheDocument();
  });
});
