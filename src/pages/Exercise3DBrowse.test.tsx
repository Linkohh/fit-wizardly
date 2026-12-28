import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { resetExercise3DNoticeForTests } from '@/features/exercise-3d/noticeConsent';
import { resetWebGLSupportCacheForTests } from '@/features/exercise-3d/webgl';
import { usePreferencesStore } from '@/stores/preferencesStore';
import Exercise3DBrowsePage from './Exercise3DBrowse';

const view = () => render(<Exercise3DBrowsePage />, { wrapper: MemoryRouter });
// A role query over 680 buttons takes longer than the test timeout.
const items = () => [...document.querySelectorAll<HTMLButtonElement>('li button:not([aria-pressed])')];

beforeEach(() => {
  vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
  vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.test/v2');
  resetWebGLSupportCacheForTests(true);
  resetExercise3DNoticeForTests();
  usePreferencesStore.setState({ favorites: [], offlineQueue: [] });
});
afterEach(() => {
  vi.unstubAllEnvs();
  resetWebGLSupportCacheForTests();
});

it('lists all 680 movements and narrows them by name and muscle', () => {
  view();
  expect(items()).toHaveLength(680);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '  barbell BENCH press ' } });
  expect(items().length).toBeLessThan(20);
  expect(items().some((item) => item.textContent?.startsWith('Barbell Bench Press'))).toBe(true);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Calves' } });
  expect(items()).toHaveLength(0);
  expect(screen.getByText('No exercise matches your search.')).toBeInTheDocument();
});

it('opens a movement with the download notice before anything loads', () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch');
  view();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '90/90 hip' } });
  fireEvent.click(items()[0]);
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByRole('button', { name: 'Show 3D guide' })).toBeInTheDocument();
  expect(fetchSpy).not.toHaveBeenCalled();
});

it('saves a movement from its row or its popup, and can show favorites only', () => {
  view();
  const search = screen.getByRole('searchbox');
  const favoritesOnly = screen.getByText('Favorites').closest('button')!;
  fireEvent.click(favoritesOnly);
  expect(screen.getByText('Tap the heart on an exercise to save it here.')).toBeInTheDocument();
  fireEvent.click(favoritesOnly);

  fireEvent.change(search, { target: { value: '90/90 hip' } });
  const name = items()[0].querySelector('span')!.textContent!;
  fireEvent.click(screen.getByRole('button', { name: `Add ${name} to favorites` }));
  expect(usePreferencesStore.getState().favorites).toEqual([expect.stringMatching(/^motion:/)]);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  fireEvent.change(search, { target: { value: '' } });
  fireEvent.click(favoritesOnly);
  expect(items()).toHaveLength(1);

  fireEvent.click(items()[0]);
  const heart = within(screen.getByRole('dialog')).getByRole('button', { name: `Remove ${name} from favorites` });
  expect(heart).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(heart);
  expect(usePreferencesStore.getState().favorites).toEqual([]);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});
