import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { CONSENT_STORAGE_KEY } from '@/lib/consent';
import * as platform from '@/lib/platform';
import * as dataExport from '@/lib/dataExport';
import * as dataImport from '@/lib/dataImport';
import { Profile } from './Profile';

const mocks = vi.hoisted(() => ({
  themeMode: 'system' as 'light' | 'dark' | 'system',
  setMode: vi.fn(),
  updateSettings: vi.fn(),
  requestPermission: vi.fn(async () => ({
    available: true,
    permission: 'granted' as const,
    source: 'native' as const,
  })),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => fallback ?? key,
    i18n: {
      language: 'en',
      changeLanguage: vi.fn(),
    },
  }),
}));

vi.mock('@/lib/i18n', () => ({
  LAUNCH_LANGUAGES: [
    { code: 'en', name: 'English', flag: '🇺🇸', launchReady: true },
    { code: 'es', name: 'Español', flag: '🇪🇸', launchReady: true },
  ],
  changeLanguage: vi.fn(),
  isLaunchLanguage: (code: string | undefined) => code === 'en' || code === 'es',
}));

vi.mock('@/stores/themeStore', () => ({
  useThemeStore: (selector?: (state: {
    mode: 'light' | 'dark' | 'system';
    setMode: (mode: 'light' | 'dark' | 'system') => void;
  }) => unknown) => {
    const state = {
      mode: mocks.themeMode,
      setMode: mocks.setMode,
    };

    return selector ? selector(state) : state;
  },
}));

vi.mock('@/hooks/useUserPreferences', () => ({
  usePreferencesStore: () => ({
    settings: {
      sounds: true,
      haptics: true,
      motionTilt: true,
    },
    updateSettings: mocks.updateSettings,
  }),
}));

vi.mock('@/hooks/use-motion-preferences', () => ({
  useMotionPreferences: () => ({
    shouldReduceMotion: false,
    prefersReducedMotion: false,
    reducedMotionEnabled: false,
  }),
}));

vi.mock('@/hooks/use-motion-tilt-status', () => ({
  useMotionTiltStatus: () => ({
    status: {
      available: true,
      permission: 'prompt',
      source: 'native',
    },
    isRefreshing: false,
    isRequestingPermission: false,
    refreshStatus: vi.fn(),
    requestPermission: mocks.requestPermission,
  }),
}));

vi.mock('@/stores/trainerStore', () => ({
  useTrainerStore: (selector?: (state: {
    isTrainerMode: boolean;
    setTrainerMode: (enabled: boolean) => void;
  }) => unknown) => {
    const state = {
      isTrainerMode: false,
      setTrainerMode: vi.fn(),
    };

    return selector ? selector(state) : state;
  },
}));

vi.mock('@/stores/planStore', () => ({
  usePlanStore: (selector?: (state: {
    preferredWeightUnit: 'lbs' | 'kg';
    setPreferredWeightUnit: (unit: 'lbs' | 'kg') => void;
    planHistory: unknown[];
    workoutLogs: unknown[];
    personalRecords: unknown[];
  }) => unknown) => {
    const state = {
      preferredWeightUnit: 'lbs' as const,
      setPreferredWeightUnit: vi.fn(),
      planHistory: [],
      workoutLogs: [],
      personalRecords: [],
    };

    return selector ? selector(state) : state;
  },
}));

vi.mock('@/stores/authStore', () => ({
  useAuthStore: (selector?: (state: {
    user: {
      email: string;
      user_metadata: {
        full_name: string;
      };
    };
    profile: {
      is_trainer: boolean;
    };
    signOut: () => void;
  }) => unknown) => {
    const state = {
      user: {
        email: 'tester@example.com',
        user_metadata: {
          full_name: 'Test User',
        },
      },
      profile: {
        is_trainer: false,
      },
      signOut: vi.fn(),
    };

    return selector ? selector(state) : state;
  },
}));

vi.mock('@/components/measurements/BodyTracker', () => ({
  BodyTracker: () => <div>Body tracker</div>,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe('Profile motion tilt controls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.themeMode = 'system';
  });

  it('keeps the motion tilt switch and shows the enable affordance outside the hero', () => {
    render(<Profile />, { wrapper: MemoryRouter });

    expect(screen.getByText('Motion Tilt')).toBeInTheDocument();
    expect(screen.getByText('Motion tilt access')).toBeInTheDocument();
    expect(screen.getByText('Tap to enable motion tilt')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Enable' }));

    expect(mocks.requestPermission).toHaveBeenCalledTimes(1);
  });

  it('uses the shared aetheric theme icon pill in app settings and dispatches theme changes', () => {
    render(<Profile />, { wrapper: MemoryRouter });

    const themeToggle = screen.getByTestId('profile-theme-toggle');
    const [lightButton, systemButton, darkButton] = within(themeToggle).getAllByRole('button');

    expect(themeToggle).toHaveClass('profile-theme-toggle');
    expect([lightButton, systemButton, darkButton].map((button) => button.getAttribute('aria-label'))).toEqual([
      'Light',
      'System',
      'Dark',
    ]);
    expect(lightButton).toHaveClass('profile-theme-button');
    expect(systemButton).toHaveClass('profile-theme-button');
    expect(darkButton).toHaveClass('profile-theme-button');
    expect(systemButton).toHaveAttribute('data-selected', 'true');
    expect(lightButton).toHaveAttribute('data-selected', 'false');
    expect(darkButton).toHaveAttribute('data-selected', 'false');

    fireEvent.click(lightButton);
    fireEvent.click(systemButton);
    fireEvent.click(darkButton);

    expect(mocks.setMode).toHaveBeenNthCalledWith(1, 'light');
    expect(mocks.setMode).toHaveBeenNthCalledWith(2, 'system');
    expect(mocks.setMode).toHaveBeenNthCalledWith(3, 'dark');
  });
});

describe('Profile about & support group', () => {
  afterEach(() => {
    localStorage.removeItem(CONSENT_STORAGE_KEY);
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each([
    ['android', 'true', true],
    ['android', 'false', false],
    ['web', 'true', false],
    ['ios', 'true', false],
  ] as const)('gates update checks on %s with previews set to %s', (target, flag, visible) => {
    localStorage.setItem(CONSENT_STORAGE_KEY, 'true');
    vi.stubEnv('VITE_ANDROID_PREVIEW_UPDATES', flag);
    vi.spyOn(platform, 'getNativePlatform').mockReturnValue(target);
    render(<Profile />, { wrapper: MemoryRouter });
    expect(Boolean(screen.queryByRole('button', { name: 'android_update.check' }))).toBe(visible);
  });

  it('identifies the installed Android preview without changing the changelog version', () => {
    vi.stubEnv('VITE_ANDROID_PREVIEW_BUILD', '290');
    render(<Profile />, { wrapper: MemoryRouter });
    expect(screen.getByTestId('profile-app-version')).toHaveTextContent('0.0.0-test-preview.290');
  });

  it('links to About, Guide and Legal and shows the build version', () => {
    render(<Profile />, { wrapper: MemoryRouter });

    expect(screen.getByRole('link', { name: 'profile.about_support.about' })).toHaveAttribute('href', '/about');
    expect(screen.getByRole('link', { name: 'profile.about_support.guide' })).toHaveAttribute('href', '/guide');
    expect(screen.getByRole('link', { name: 'profile.about_support.legal' })).toHaveAttribute('href', '/legal');
    expect(screen.getByTestId('profile-app-version')).toHaveTextContent('0.0.0-test');
  });

  it("opens the What's new release notes from the version row", () => {
    render(<Profile />, { wrapper: MemoryRouter });

    fireEvent.click(screen.getByTestId('profile-version-row'));
    expect(screen.getByRole('dialog', { name: 'about.whats_new.title' })).toBeInTheDocument();
  });
});

describe('Profile coach mode toggle', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('hides the Coach Mode toggle when the coach flag is off', () => {
    vi.stubEnv('VITE_FEATURE_COACH', 'false');

    render(<Profile />, { wrapper: MemoryRouter });

    expect(screen.queryByTestId('profile-coach-mode')).not.toBeInTheDocument();
    expect(screen.queryByText('Coach Mode')).not.toBeInTheDocument();
  });

  it('shows the Coach Mode toggle when the coach flag is on', () => {
    vi.stubEnv('VITE_FEATURE_COACH', 'true');

    render(<Profile />, { wrapper: MemoryRouter });

    const coachRow = screen.getByTestId('profile-coach-mode');
    expect(within(coachRow).getByText('Coach Mode')).toBeInTheDocument();
    expect(within(coachRow).getByRole('switch')).toBeInTheDocument();
  });
});

describe('Profile data export', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not claim success when the backup was not shared', async () => {
    const exportSpy = vi.spyOn(dataExport, 'downloadUserDataExport').mockResolvedValue(false);
    render(<Profile />, { wrapper: MemoryRouter });

    fireEvent.click(screen.getByRole('button', { name: /export/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
    exportSpy.mockRestore();
  });
});

describe('Profile restore from backup', () => {
  beforeEach(() => vi.clearAllMocks());

  const pickFile = () => {
    render(<Profile />, { wrapper: MemoryRouter });
    const input = screen.getByTestId('restore-backup-input');
    fireEvent.change(input, { target: { files: [new File(['{}'], 'backup.json', { type: 'application/json' })] } });
  };

  it('says how many items were restored', async () => {
    const spy = vi.spyOn(dataImport, 'restoreFromBackupFile').mockResolvedValue({
      added: { plans: 1, workoutLogs: 2, personalRecords: 0, nutritionDays: 0, foods: 0, measurements: 0, readinessCheckIns: 0, customExercises: 0, badges: 0, favorites: 0 },
      skipped: 4,
      total: 7,
    });
    pickFile();
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(toast.error).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('says so when the device already has everything', async () => {
    const spy = vi.spyOn(dataImport, 'restoreFromBackupFile').mockResolvedValue({
      added: { plans: 0, workoutLogs: 0, personalRecords: 0, nutritionDays: 0, foods: 0, measurements: 0, readinessCheckIns: 0, customExercises: 0, badges: 0, favorites: 0 },
      skipped: 3,
      total: 3,
    });
    pickFile();
    await waitFor(() => expect(toast.info).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('shows an error, not success, for a file that is not a backup', async () => {
    const spy = vi.spyOn(dataImport, 'restoreFromBackupFile').mockRejectedValue(new dataImport.BackupError('not_a_backup', 'x'));
    pickFile();
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
