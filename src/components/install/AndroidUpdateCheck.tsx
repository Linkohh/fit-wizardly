import { CheckCircle2, Download, RefreshCw } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { hasStoredConsent, onConsentChange } from '@/lib/consent';
import { PREVIEW_APK_URL, startPreviewCheck } from './androidPreview';

type CheckState = 'idle' | 'checking' | 'current' | 'failed' | { build: number };

export function AndroidUpdateCheck() {
  const hasConsent = useSyncExternalStore(onConsentChange, hasStoredConsent, () => false);
  return hasConsent ? <UpdateButton /> : null;
}

function UpdateButton() {
  const { t } = useTranslation();
  const [state, setState] = useState<CheckState>('idle');
  const checking = state === 'checking';

  useEffect(() => {
    if (!checking) return;
    let active = true;
    const request = startPreviewCheck();
    void request.result.then(
      (build) => {
        if (active) setState(build === null ? 'current' : { build });
      },
      () => {
        if (active) setState('failed');
      },
    );
    return () => {
      active = false;
      request.cancel();
    };
  }, [checking]);

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        className="h-auto min-h-11 w-full whitespace-normal"
        disabled={checking}
        onClick={() => setState('checking')}
      >
        <RefreshCw aria-hidden="true" className={checking ? 'motion-safe:animate-spin' : ''} />
        {checking ? t('android_update.checking') : t('android_update.check')}
      </Button>
      <UpdateResult state={state} />
    </div>
  );
}

function UpdateResult({ state }: { state: CheckState }) {
  const { t } = useTranslation();
  return (
    <>
      <div role="status" className="text-center text-sm text-muted-foreground empty:hidden">
        {state === 'checking' && <span className="sr-only">{t('android_update.checking')}</span>}
        {state === 'current' && (
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
            {t('android_update.current')}
          </span>
        )}
        {state === 'failed' && t('android_update.failed')}
        {typeof state === 'object' && t('android_update.description', { build: state.build })}
      </div>
      {typeof state === 'object' && (
        <Button asChild className="w-full">
          <a href={PREVIEW_APK_URL} rel="noreferrer">
            <Download aria-hidden="true" />
            {t('android_update.update')}
          </a>
        </Button>
      )}
    </>
  );
}
