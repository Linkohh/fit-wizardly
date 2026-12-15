import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useReminderSync } from './useReminderSync';

const mocks = vi.hoisted(() => ({
  native: true,
  daysPerWeek: null as number | null,
  storage: new Map<string, string>(),
  schedule: vi.fn(async () => undefined),
  resume: null as null | (() => void),
}));

vi.mock('@/lib/platform', () => ({ isNativeApp: () => mocks.native }));

vi.mock('@/lib/storage/appStorage', () => ({
  appStorage: {
    getItem: async (name: string) => mocks.storage.get(name) ?? null,
    setItem: async (name: string, value: string) => {
      mocks.storage.set(name, value);
    },
  },
}));

vi.mock('@/stores/planStore', () => ({
  usePlanStore: (selector: (state: unknown) => unknown) =>
    selector({
      currentPlan: mocks.daysPerWeek
        ? { selections: { daysPerWeek: mocks.daysPerWeek }, workoutDays: [] }
        : null,
    }),
}));

vi.mock('@/hooks/useLocalNotifications', () => {
  const api = { scheduleWorkoutReminders: mocks.schedule };
  return { useLocalNotifications: () => api };
});

vi.mock('@/lib/appResume', () => ({
  onAppResume: (callback: () => void) => {
    mocks.resume = callback;
    return () => {
      mocks.resume = null;
    };
  },
}));

const KEY = 'fitwizard-reminders';
const save = (settings: object) => mocks.storage.set(KEY, JSON.stringify(settings));
const saved = () => JSON.parse(mocks.storage.get(KEY) ?? 'null');
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('useReminderSync', () => {
  beforeEach(() => {
    mocks.native = true;
    mocks.daysPerWeek = null;
    mocks.storage.clear();
    mocks.schedule.mockClear();
  });

  it('schedules saved reminders again on launch and on resume', async () => {
    save({ enabled: true, days: [2, 4], hour: 7, minute: 30 });
    renderHook(() => useReminderSync());

    await waitFor(() => expect(mocks.schedule).toHaveBeenCalledWith([2, 4], 7, 30));
    mocks.schedule.mockClear();
    mocks.resume?.();
    await waitFor(() => expect(mocks.schedule).toHaveBeenCalledWith([2, 4], 7, 30));
  });

  it('moves the days with the plan when they were never edited', async () => {
    mocks.daysPerWeek = 4;
    save({ enabled: true, days: [1, 3, 5], hour: 18, minute: 0 });
    renderHook(() => useReminderSync());

    await waitFor(() => expect(mocks.schedule).toHaveBeenCalledWith([1, 2, 4, 5], 18, 0));
    expect(saved().days).toEqual([1, 2, 4, 5]);
  });

  it('keeps days the person picked', async () => {
    mocks.daysPerWeek = 4;
    save({ enabled: true, days: [1, 3, 5], hour: 18, minute: 0, followsPlan: false });
    renderHook(() => useReminderSync());

    await waitFor(() => expect(mocks.schedule).toHaveBeenCalledWith([1, 3, 5], 18, 0));
    expect(saved().days).toEqual([1, 3, 5]);
  });

  it('keeps unusual days saved before edits were recorded', async () => {
    mocks.daysPerWeek = 4;
    save({ enabled: true, days: [0, 6], hour: 9, minute: 0 });
    renderHook(() => useReminderSync());

    await waitFor(() => expect(mocks.schedule).toHaveBeenCalledWith([0, 6], 9, 0));
  });

  it('does nothing when reminders are off', async () => {
    save({ enabled: false, days: [1, 3, 5], hour: 18, minute: 0 });
    renderHook(() => useReminderSync());
    await settle();

    expect(mocks.schedule).not.toHaveBeenCalled();
  });

  it('does nothing on the web', async () => {
    mocks.native = false;
    save({ enabled: true, days: [1], hour: 18, minute: 0 });
    renderHook(() => useReminderSync());
    await settle();

    expect(mocks.schedule).not.toHaveBeenCalled();
  });
});
