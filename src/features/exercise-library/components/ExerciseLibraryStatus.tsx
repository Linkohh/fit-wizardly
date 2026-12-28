import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { describeSyncError } from '../syncErrorReason';
import { useCatalogRefresh } from '../useCatalogRefresh';
import { useExerciseLibrary } from '../useExerciseLibrary';

function CatalogStatusDetails() {
  const { t } = useTranslation();
  const { source, isStale, syncStatus, lastSyncedAt, error, refresh } =
    useExerciseLibrary({ loadOnMount: 'if-needed' });
  const { isRefreshPending, refreshCatalog } = useCatalogRefresh(refresh);
  const isBusy = isRefreshPending || syncStatus === 'loading' || syncStatus === 'refreshing';
  const failure = describeSyncError(error);

  const fields = [
    { label: 'active_source', value: t(`exercises.library.status.source_${source}`) },
    { label: 'stale', value: t(`exercises.library.status.${isStale ? 'yes' : 'no'}`) },
    { label: 'sync_status', value: t(`exercises.library.status.sync_${syncStatus}`) },
    { label: 'last_synced', value: lastSyncedAt
      ? new Date(lastSyncedAt).toLocaleString()
      : t('exercises.library.status.never') },
  ];

  return (
    <div className="space-y-3 px-4 pb-4 text-sm">
      <dl className="space-y-2">
        {fields.map(({ label, value }) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-muted-foreground">{t(`exercises.library.status.${label}`)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {failure && (
        <p role="status">
          {t(`exercises.library.status.reason_${failure.key}`, {
            code: failure.key === 'http' ? failure.code : undefined,
          })}
        </p>
      )}
      <Button variant="outline" className="min-h-11 w-full" disabled={isBusy} onClick={refreshCatalog}>
        {t(isBusy ? 'exercises.library.status.sync_refreshing' : 'exercises.library.status.refresh')}
      </Button>
    </div>
  );
}

export function ExerciseLibraryStatus() {
  const { t } = useTranslation();
  const [hasOpened, setHasOpened] = useState(false);

  return (
    <details
      data-testid="exercise-library-status"
      className="rounded-md border border-input bg-background"
      onToggle={(event) => {
        if (event.currentTarget.open) setHasOpened(true);
      }}
    >
      <summary className="min-h-11 cursor-pointer rounded-md px-4 py-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {t('exercises.library.status.summary')}
      </summary>
      {hasOpened && <CatalogStatusDetails />}
    </details>
  );
}
