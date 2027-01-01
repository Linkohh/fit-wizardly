import { format } from 'date-fns';
import { Copy, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { RightClickMenu, type MenuAction } from '@/components/common/RightClickMenu';
import { copyText } from '@/lib/copyText';
import { usePlanStore } from '@/stores/planStore';
import type { WorkoutLog } from '@/types/fitness';
import { WorkoutHistoryCard } from './WorkoutHistoryCard';

/** One finished workout in History, with its right-click menu. */
export function HistoryEntry({ log }: { log: WorkoutLog }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    // Only while the plan it came from is still on the device.
    const canRepeat = usePlanStore((state) => Boolean(state.getPlanById?.(log.planId)?.workoutDays[log.dayIndex]));

    const actions: MenuAction[] = [
        {
            label: t('menu.copy_summary'),
            icon: Copy,
            run: () =>
                void copyText(
                    t('menu.summary', {
                        day: log.dayName,
                        date: format(new Date(log.startedAt), 'MMM d, yyyy'),
                        minutes: Math.round(log.duration),
                        volume: log.totalVolume.toLocaleString('en-US'),
                        exercises: log.exercises.length,
                    }),
                    t('menu.copied'),
                    t('menu.copy_failed'),
                ),
        },
    ];
    if (canRepeat) {
        actions.push({
            label: t('menu.repeat'),
            icon: RotateCcw,
            run: () => navigate(`/workout/${log.planId}/${log.dayIndex}`),
        });
    }

    return (
        <RightClickMenu actions={actions}>
            <div>
                <WorkoutHistoryCard log={log} />
            </div>
        </RightClickMenu>
    );
}
