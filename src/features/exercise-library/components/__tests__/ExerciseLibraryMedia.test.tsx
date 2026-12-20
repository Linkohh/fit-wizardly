import en from '@/locales/en.json';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExerciseLibraryMedia } from '../ExerciseLibraryMedia';
import type { ExerciseLibraryRecord } from '../../types';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const labels: Record<string,string> = en.exerciseGuide;
      return labels[key.replace(/^exerciseGuide\./, '')] ?? key;
    },
    i18n: {
      language: 'en',
    },
  }),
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

describe('ExerciseLibraryMedia', () => {
  it('renders the image-backed hero when a usable image URL exists', () => {
    render(
      <ExerciseLibraryMedia
        exercise={buildExercise({
          imageUrl: 'https://cdn.example.com/push-up.jpg',
          imageUrls: ['https://cdn.example.com/push-up.jpg'],
        })}
      />
    );

    expect(screen.getByRole('img', { name: 'Push-Up' })).toBeInTheDocument();
    expect(screen.getByText('Image')).toBeInTheDocument();
  });

  it('loads photos lazily and decodes them off the main thread', () => {
    render(
      <ExerciseLibraryMedia
        exercise={buildExercise({
          imageUrl: 'https://cdn.example.com/push-up.jpg',
          imageUrls: ['https://cdn.example.com/push-up.jpg'],
        })}
      />
    );

    const image = screen.getByRole('img', { name: 'Push-Up' });
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('decoding', 'async');
  });

  it('shows loading until the detail photo arrives and resets on a different photo', () => {
    function detail(id: number) {
      const url = 'https://cdn.example.com/' + id + '.jpg';
      return (
        <ExerciseLibraryMedia
          allowViewToggle
          exercise={buildExercise({
            id: 'wger:' + id,
            sourceId: id,
            imageUrl: url,
            imageUrls: [url],
          })}
        />
      );
    }
    const { rerender } = render(detail(1));
    expect(screen.getByRole('status')).toHaveTextContent('common.loading');
    const image = screen.getByAltText('Push-Up');
    expect(image).toHaveAttribute('loading', 'eager');
    fireEvent.load(image);
    expect(screen.queryByRole('status')).toBeNull();
    expect(image).toBeVisible();

    rerender(detail(2));
    expect(screen.getByRole('status')).toBeVisible();
    fireEvent.error(screen.getByAltText('Push-Up'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Muscle map')).toBeVisible();
  });

  it('uses the anatomy fallback when a detail request stalls', () => {
    vi.useFakeTimers();
    try {
      const imageUrl = 'https://cdn.example.com/stalled.jpg';
      render(
        <ExerciseLibraryMedia
          allowViewToggle
          exercise={buildExercise({ imageUrl, imageUrls: [imageUrl] })}
        />
      );
      expect(screen.getByRole('status')).toBeVisible();
      act(() => {
        vi.advanceTimersByTime(12_000);
      });
      expect(screen.queryByRole('status')).toBeNull();
      expect(screen.getByText('Muscle map')).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  it('steps through unique stills only on request and recovers from a broken alternate', () => {
    const base = 'https://wger.de/media/exercise-images/1/';
    const [first, second, third] = ['1.png', '2.png', '3.png'].map((file) => base + file);
    const exercise = buildExercise({
      imageUrl: first,
      imageUrls: [
        first,
        first,
        'https://example.com/extra.png',
        base + 'moving.gif',
        second,
        third,
      ],
    });
    const { rerender } = render(<ExerciseLibraryMedia exercise={exercise} />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<ExerciseLibraryMedia exercise={exercise} allowViewToggle />);
    const photo = () => screen.getByAltText('Push-Up');
    const next = () => screen.getByRole('button', { name: 'Next image' });
    const previous = () => screen.getByRole('button', { name: 'Previous image' });
    expect(photo()).toHaveAttribute('src', first);
    expect(document.querySelectorAll('img')).toHaveLength(1);
    fireEvent.click(next());
    expect(photo()).toHaveAttribute('src', second);
    fireEvent.error(photo());
    expect(photo()).toHaveAttribute('src', third);
    fireEvent.click(next());
    expect(photo()).toHaveAttribute('src', first);
    fireEvent.click(previous());
    expect(photo()).toHaveAttribute('src', third);
    rerender(
      <ExerciseLibraryMedia exercise={{ ...exercise, id: 'wger:2', sourceId: 2 }} allowViewToggle />
    );
    expect(photo()).toHaveAttribute('src', first);
    fireEvent.error(photo());
    expect(photo()).toHaveAttribute('src', second);
    fireEvent.error(photo());
    fireEvent.error(photo());
    expect(screen.getByText('Muscle map')).toBeVisible();
  });

  it('renders the anatomy fallback when no image is available but muscles are mappable', () => {
    render(<ExerciseLibraryMedia exercise={buildExercise()} />);

    expect(screen.getByText('Muscle map')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Push-Up' })).not.toBeInTheDocument();
  });

  it('falls back from a failed image to the anatomy renderer', () => {
    render(
      <ExerciseLibraryMedia
        exercise={buildExercise({
          imageUrl: 'https://cdn.example.com/push-up.jpg',
          imageUrls: ['https://cdn.example.com/push-up.jpg'],
        })}
      />
    );

    fireEvent.error(screen.getByRole('img', { name: 'Push-Up' }));

    expect(screen.getByText('Muscle map')).toBeInTheDocument();
  });

  it('uses the brand fallback when the exercise cannot be mapped anatomically', () => {
    render(
      <ExerciseLibraryMedia
        exercise={buildExercise({
          primaryMuscles: ['Mystery Muscle'],
          secondaryMuscles: [],
        })}
      />
    );

    expect(screen.getByText('Fallback')).toBeInTheDocument();
  });

  it('shows a front/back toggle for dual-side anatomy when enabled', () => {
    render(
      <ExerciseLibraryMedia
        allowViewToggle
        exercise={buildExercise({
          primaryMuscles: ['Chest'],
          secondaryMuscles: ['Upper Back'],
        })}
      />
    );

    expect(screen.getByRole('button', { name: /show front muscle map/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /show back muscle map/i })).toBeInTheDocument();
  });
});
