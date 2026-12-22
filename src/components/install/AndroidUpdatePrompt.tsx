import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { hasStoredConsent, onConsentChange } from '@/lib/consent';
import { useAuthStore } from '@/stores/authStore';
import { usePlanStore } from '@/stores/planStore';
import {
  PREVIEW_APK_URL,
  readDismissedBuild,
  rememberDismissedBuild,
  watchAndroidPreview,
} from './androidPreview';

export default function AndroidUpdatePrompt() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const hasConsent = useSyncExternalStore(onConsentChange, hasStoredConsent, () => false);
  const isAuthenticating = useAuthStore((state) => state.isLoading || state.showAuthModal);
  const hasWorkout = usePlanStore((state) => Boolean(state.activeWorkout));
  const [available, setAvailable] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState<number | null>(readDismissedBuild);
  // Update now also closes the dialog. That must not be remembered: if the download or install
  // fails, the next launch should offer the update again.
  const startedUpdate = useRef(false);

  useEffect(() => {
    if (!hasConsent) return;
    return watchAndroidPreview(setAvailable);
  }, [hasConsent]);

  if (!hasConsent || isAuthenticating || hasWorkout || pathname.startsWith('/workout/'))
    return null;
  if (
    pathname === '/onboarding' ||
    pathname === '/wizard' ||
    !available ||
    (dismissed !== null && available <= dismissed)
  ) {
    return null;
  }

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (open) return;
        setDismissed(available);
        if (!startedUpdate.current) rememberDismissedBuild(available);
        startedUpdate.current = false;
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('android_update.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('android_update.description', { build: available })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('android_update.later')}</AlertDialogCancel>
          <AlertDialogAction asChild>
            <a
              href={PREVIEW_APK_URL}
              rel="noreferrer"
              onClick={() => {
                startedUpdate.current = true;
              }}
            >
              {t('android_update.update')}
            </a>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
