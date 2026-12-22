import { CloudOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { healthSyncConsent, withdrawHealthSyncConsent } from '@/lib/healthConsent';
import { useAuthStore } from '@/stores/authStore';

/** Withdraws the health-data consent: stops syncing and signs out; this device keeps its data. */
export function StopCloudBackupRow() {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  if (!healthSyncConsent(user)) return null;

  async function stop() {
    try {
      await withdrawHealthSyncConsent();
      await signOut({ quiet: true });
      toast.success(t('healthConsent.stopped'));
    } catch (error) {
      console.error('[FitWizard] Could not stop cloud backup.', error);
      toast.error(t('healthConsent.failed'));
    }
  }

  return (
    <Button variant="outline" className="w-full justify-start gap-2" onClick={() => void stop()}>
      <CloudOff className="h-4 w-4" />
      {t('healthConsent.stop')}
    </Button>
  );
}
