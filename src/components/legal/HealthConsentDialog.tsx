import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { PolicySections } from '@/components/legal/PolicySections';
import { PRIVACY_SECTIONS } from '@/components/legal/policyData';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { grantHealthSyncConsent, healthSyncConsent } from '@/lib/healthConsent';
import { useAuthStore } from '@/stores/authStore';

/**
 * Shown after sign-in until the person agrees or backs out. "Not now" signs out,
 * which leaves their data on this device.
 */
export function HealthConsentDialog() {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const signOut = useAuthStore((state) => state.signOut);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);

  const open = !isLoading && !!user && !healthSyncConsent(user);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      console.error('[FitWizard] Could not save the backup choice.', error);
      toast.error(t('healthConsent.failed'));
    } finally {
      setAgreed(false);
      setBusy(false);
    }
  }

  return (
    <AlertDialog open={open}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        {/* Read here: any other page would be covered by this same dialog. */}
        {reading ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('consent.reader_privacy')}</AlertDialogTitle>
              <AlertDialogDescription className="sr-only">{t('healthConsent.body')}</AlertDialogDescription>
            </AlertDialogHeader>
            <PolicySections sections={PRIVACY_SECTIONS} prefix="health-" />
            <Button variant="outline" onClick={() => setReading(false)}>
              {t('consent.reader_back')}
            </Button>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('healthConsent.title')}</AlertDialogTitle>
              <AlertDialogDescription>{t('healthConsent.body')}</AlertDialogDescription>
            </AlertDialogHeader>
            <Button variant="link" className="h-auto justify-start p-0" onClick={() => setReading(true)}>
              {t('consent.reader_privacy')}
            </Button>
            <div className="flex items-start gap-3">
              <Checkbox
                id="health-sync-consent"
                checked={agreed}
                onCheckedChange={(checked) => setAgreed(checked === true)}
                className="mt-0.5"
              />
              <Label htmlFor="health-sync-consent" className="text-sm leading-5">
                {t('healthConsent.agree')}
              </Label>
            </div>
            <AlertDialogFooter>
              <Button variant="outline" disabled={busy} onClick={() => void run(() => signOut())}>
                {t('healthConsent.not_now')}
              </Button>
              <Button disabled={!agreed || busy} onClick={() => void run(grantHealthSyncConsent)}>
                {t('healthConsent.continue')}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
