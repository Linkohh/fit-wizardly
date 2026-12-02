import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RefreshExerciseDataRow } from '../RefreshExerciseDataRow';

const mocks = vi.hoisted(() => ({
  reset: vi.fn(),
  online: true,
  toastSuccess: vi.fn(),
  toastWarning: vi.fn(),
}));

vi.mock('react-i18next', async () => (await import('@/test/englishI18n')).reactI18nextMock);
vi.mock('../../service', () => ({ resetExerciseCatalogCache: mocks.reset }));
vi.mock('@/lib/offlineSupport', () => ({ useOnlineStatus: () => mocks.online }));
vi.mock('sonner', () => ({ toast: { success: mocks.toastSuccess, warning: mocks.toastWarning } }));

const button = () => screen.getByRole('button', { name: /refresh exercise data|refreshing/i });

describe('RefreshExerciseDataRow', () => {
  beforeEach(() => {
    mocks.online = true;
    mocks.reset.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.toastWarning.mockReset();
  });

  it('explains what it does, and that the user\'s own data is not touched', () => {
    render(<RefreshExerciseDataRow />);

    expect(button()).toBeEnabled();
    expect(screen.getByText(/your own exercises, favorites and workouts are not changed/i)).toBeInTheDocument();
    expect(button()).toHaveAccessibleDescription(/not changed/i);
  });

  it('reports success when fresh data came down', async () => {
    mocks.reset.mockResolvedValue({ source: 'live' });
    render(<RefreshExerciseDataRow />);

    await act(async () => {
      fireEvent.click(button());
    });

    expect(mocks.reset).toHaveBeenCalledTimes(1);
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Exercise data refreshed');
    expect(mocks.toastWarning).not.toHaveBeenCalled();
  });

  it.each([
    ['the download did not succeed', () => mocks.reset.mockResolvedValue(null)],
    ['the reset throws', () => mocks.reset.mockRejectedValue(new Error('boom'))],
  ])('warns, calmly, when %s', async (_label, arrange) => {
    arrange();
    render(<RefreshExerciseDataRow />);

    await act(async () => {
      fireEvent.click(button());
    });

    expect(mocks.toastWarning).toHaveBeenCalledWith(expect.stringMatching(/built-in list is still available/i));
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(button()).toBeEnabled(); // it can be tried again
  });

  it('shows progress and cannot be tapped twice while refreshing', async () => {
    let finish: (value: unknown) => void = () => undefined;
    mocks.reset.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    render(<RefreshExerciseDataRow />);

    fireEvent.click(button());

    expect(button()).toHaveTextContent('Refreshing...');
    expect(button()).toBeDisabled();
    fireEvent.click(button());
    expect(mocks.reset).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish({ source: 'live' });
    });
    expect(button()).toHaveTextContent('Refresh exercise data');
    expect(button()).toBeEnabled();
  });

  it('is disabled offline, with a reason, so the saved list is never cleared without a way to refill it', () => {
    mocks.online = false;
    render(<RefreshExerciseDataRow />);

    expect(button()).toBeDisabled();
    expect(screen.getByText(/connect to the internet/i)).toBeInTheDocument();
    fireEvent.click(button());
    expect(mocks.reset).not.toHaveBeenCalled();
  });
});
