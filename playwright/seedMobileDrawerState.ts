import type { Page } from '@playwright/test';

const ONBOARDING_STORAGE_KEY = 'fitwizard-onboarding';
const CONSENT_STORAGE_KEY = 'fitwizard_consent_v1';
const ANALYTICS_CONSENT_STORAGE_KEY = 'fitwizard_analytics_consent';
const TRAINER_STORAGE_KEY = 'fitwizard-trainer';
const THEME_STORAGE_KEY = 'fitwizard-theme';
const INSTALL_COACH_STORAGE_KEY = 'fitwizard-install-coach-v1';

export async function seedMobileDrawerState(
  page: Page,
  options: {
    themeMode?: 'light' | 'dark' | 'system';
    trainerMode?: boolean;
  } = {},
) {
  const { themeMode = 'system', trainerMode = false } = options;

  await page.addInitScript(
    ({
      onboardingKey,
      consentKey,
      analyticsConsentKey,
      trainerKey,
      themeKey,
      installCoachKey,
      mode,
      trainerMode,
    }) => {
      window.localStorage.setItem(
        onboardingKey,
        JSON.stringify({
          state: {
            isComplete: true,
            hasStarted: true,
            userData: {
              displayName: 'Codex',
              avatarEmoji: '💪',
              role: 'coach',
              interestedGoals: ['strength'],
            },
          },
          version: 0,
        }),
      );
      window.localStorage.setItem(consentKey, new Date().toISOString());
      window.localStorage.setItem(analyticsConsentKey, 'false');
      window.localStorage.setItem(
        trainerKey,
        JSON.stringify({
          state: {
            isTrainerMode: trainerMode,
            clients: [],
            selectedClientId: null,
            assignments: [],
            templates: [],
            messages: [],
          },
          version: 0,
        }),
      );
      window.localStorage.setItem(
        themeKey,
        JSON.stringify({
          state: {
            mode,
          },
          version: 0,
        }),
      );
      window.localStorage.setItem(
        installCoachKey,
        JSON.stringify({
          state: {
            hasSeenCoach: true,
            dismissed: true,
            installed: false,
          },
          version: 0,
        }),
      );
    },
    {
      onboardingKey: ONBOARDING_STORAGE_KEY,
      consentKey: CONSENT_STORAGE_KEY,
      analyticsConsentKey: ANALYTICS_CONSENT_STORAGE_KEY,
      trainerKey: TRAINER_STORAGE_KEY,
      themeKey: THEME_STORAGE_KEY,
      installCoachKey: INSTALL_COACH_STORAGE_KEY,
      mode: themeMode,
      trainerMode,
    },
  );
}
