import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { useExerciseLibrary } from './useExerciseLibrary';

export function useCatalogRefresh(refresh: ReturnType<typeof useExerciseLibrary>['refresh']) {
  const { t } = useTranslation();
  const [isRefreshPending, setIsRefreshPending] = useState(false);

  const refreshCatalog = async () => {
    setIsRefreshPending(true);
    try {
      const state = await refresh(true);
      if (state?.source === 'live') {
        toast.success(t('exercises.library.toast.refreshed'));
        return true;
      }
      toast.warning(t('exercises.library.toast.refresh_failed'));
      return false;
    } catch {
      toast.warning(t('exercises.library.toast.refresh_failed'));
      return false;
    } finally {
      setIsRefreshPending(false);
    }
  };

  return { isRefreshPending, refreshCatalog };
}
