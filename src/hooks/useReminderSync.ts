import { useEffect } from 'react';
import { isNativeApp } from '@/lib/platform';
import { onAppResume } from '@/lib/appResume';
import { usePlanStore } from '@/stores/planStore';
import { useLocalNotifications } from '@/hooks/useLocalNotifications';
import {
  defaultReminderDays,
  followsPlan,
  readReminderSettings,
  selectPlanDaysPerWeek,
  writeReminderSettings,
} from '@/hooks/useReminderSettings';

/**
 * Keeps the scheduled workout reminders in step with the saved settings without
 * a visit to Profile: on launch, on resume, and when the plan changes. Never
 * prompts for permission. Native only.
 */
export function useReminderSync(): void {
  const daysPerWeek = usePlanStore(selectPlanDaysPerWeek);
  const { scheduleWorkoutReminders } = useLocalNotifications();

  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;

    const sync = async () => {
      let settings = await readReminderSettings();
      if (cancelled || !settings) return;

      if (daysPerWeek !== null && followsPlan(settings)) {
        const days = defaultReminderDays(daysPerWeek);
        if (days.join() !== settings.days.join()) {
          settings = { ...settings, days, followsPlan: true };
          await writeReminderSettings(settings);
        }
      }

      if (settings.enabled && !cancelled) {
        await scheduleWorkoutReminders(settings.days, settings.hour, settings.minute);
      }
    };
    const run = () => void sync().catch((error) => console.error('[Notifications] Reminder sync failed:', error));

    run();
    const stop = onAppResume(run);
    return () => {
      cancelled = true;
      stop();
    };
  }, [daysPerWeek, scheduleWorkoutReminders]);
}
