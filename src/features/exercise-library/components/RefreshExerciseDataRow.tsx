import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useOnlineStatus } from '@/lib/offlineSupport';
import { cn } from '@/lib/utils';
import { resetExerciseCatalogCache } from '../service';

/**
 * Settings row: throw away the saved exercise list and download it again.
 *
 * The fix to reach for if exercises ever look out of date or odd. Only the saved
 * copy of the shared exercise list is cleared. The user's own exercises, favorites
 * and workouts live elsewhere and are never touched. It is disabled offline,
 * because clearing the saved list without being able to download a fresh one
 * would leave only the built-in copy.
 */
export function RefreshExerciseDataRow() {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const state = await resetExerciseCatalogCache();
      if (state?.source === 'live') {
        toast.success(t('profile.exercise_data.success'));
      } else {
        toast.warning(t('profile.exercise_data.failed'));
      }
    } catch {
      toast.warning(t('profile.exercise_data.failed'));
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        variant="outline"
        className="w-full justify-between"
        onClick={handleRefresh}
        disabled={isRefreshing || !isOnline}
        aria-describedby="refresh-exercise-data-help"
      >
        <span className="flex items-center gap-2">
          <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} aria-hidden="true" />
          {isRefreshing ? t('profile.exercise_data.working') : t('profile.exercise_data.button')}
        </span>
      </Button>
      <p id="refresh-exercise-data-help" className="text-xs text-muted-foreground">
        {isOnline ? t('profile.exercise_data.description') : t('profile.exercise_data.offline')}
      </p>
    </div>
  );
}
