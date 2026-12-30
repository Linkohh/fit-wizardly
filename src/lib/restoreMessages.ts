import type { TFunction } from 'i18next';
import { toast } from 'sonner';
import { BackupError, type RestoreSummary } from '@/lib/dataImport';

export function showRestoreResult(t: TFunction, { added, skipped }: RestoreSummary): void {
    const addedTotal = Object.values(added).reduce((sum, count) => sum + count, 0);
    if (addedTotal === 0) {
        toast.info(t('profile.restore_nothing_new', 'Nothing to restore: this device already has everything in the backup.'));
    } else {
        toast.success(t('profile.restore_success', {
            defaultValue: 'Restored {{count}} items. Anything already on this device was kept ({{skipped}} skipped).',
            count: addedTotal,
            skipped,
        }));
    }
}

export function showRestoreError(t: TFunction, error: unknown): void {
    if (!(error instanceof BackupError)) {
        console.error('Restore failed:', error);
        toast.error(t('profile.restore_error', 'Restore failed. Nothing was changed.'));
        return;
    }
    const messages: Record<BackupError['code'], string> = {
        too_large: t('profile.restore_too_large', 'That file is too large to be a FitWizard backup.'),
        not_json: t('profile.restore_not_json', 'That file could not be read as a backup.'),
        not_a_backup: t('profile.restore_not_a_backup', 'That file is not a FitWizard backup.'),
        too_new: t('profile.restore_too_new', 'That backup was made by a newer version of the app. Update the app and try again.'),
        too_old: t('profile.restore_too_old', 'That backup is too old to restore.'),
    };
    toast.error(messages[error.code]);
}
