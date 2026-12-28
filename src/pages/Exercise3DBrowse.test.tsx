import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { resetExercise3DNoticeForTests } from '@/features/exercise-3d/noticeConsent';
import { resetWebGLSupportCacheForTests } from '@/features/exercise-3d/webgl';
import Exercise3DBrowsePage from './Exercise3DBrowse';

const view = () => render(<Exercise3DBrowsePage />, { wrapper: MemoryRouter });
// A role query over 680 buttons takes longer than the test timeout.
const items = () => [...document.querySelectorAll<HTMLButtonElement>('li button')];

beforeEach(() => {
  vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
  vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.test/v2');
  resetWebGLSupportCacheForTests(true);
  resetExercise3DNoticeForTests();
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
