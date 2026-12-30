/**
 * Backup files handed to the app: opened from Android's Files app, or dragged
 * onto the window, one or several. Nothing is restored until the user agrees.
 */
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { useStoresHydrated } from '@/hooks/useStoresHydrated';
import { parseBackup, restoreFromBackup, type RestoreSummary } from '@/lib/dataImport';
import { onFilesDropped, readOpenedFile } from '@/lib/desktop';
import { getNativePlatform } from '@/lib/platform';
import { showRestoreError, showRestoreResult } from '@/lib/restoreMessages';

/** The file the app was started with; a reload must not ask about it twice. */
const ASKED_KEY = 'fitwizard-opened-file';

type Backup = Record<string, unknown>;

function together(summaries: RestoreSummary[]): RestoreSummary {
    return summaries.reduce((all, one) => {
        const added = { ...all.added };
        for (const [name, count] of Object.entries(one.added)) {
            added[name as keyof typeof added] = (added[name as keyof typeof added] ?? 0) + count;
        }
        return { added, skipped: all.skipped + one.skipped, total: all.total + one.total };
    });
}

export function OpenedBackup() {
    const { t } = useTranslation();
    // Restoring before the saved data has loaded would be overwritten by it.
    const hydrated = useStoresHydrated();
    const [backups, setBackups] = useState<Backup[]>([]);

    /** Checks each file; asks about those that are backups. */
    const receive = useCallback(
        async (files: Array<() => Promise<string>>) => {
            const found: Backup[] = [];
            for (const read of files) {
                try {
                    found.push(parseBackup(await read()));
                } catch (error) {
                    showRestoreError(t, error);
                }
            }
            if (found.length) setBackups(found);
        },
        [t],
    );

    // Android: "Open with" from the Files app, and drags from other apps.
    useEffect(() => {
        if (getNativePlatform() !== 'android') return;
        let cancelled = false;
        const handles: Array<{ remove: () => Promise<void> }> = [];
        const keep = (handle: { remove: () => Promise<void> }) => {
            if (cancelled) void handle.remove();
            else handles.push(handle);
        };
        const open = (url: string) => {
            if (/^(content|file):/.test(url)) return receive([() => readOpenedFile(url)]);
        };

        void onFilesDropped((texts) => void receive(texts.map((text) => () => Promise.resolve(text))))
            .then(keep)
            .catch((error: unknown) => console.error('[OpenedBackup] Could not watch for drops:', error));

        void import('@capacitor/app')
            .then(async ({ App }) => {
                keep(await App.addListener('appUrlOpen', ({ url }) => void open(url)));
                const launch = await App.getLaunchUrl();
                if (!cancelled && launch?.url && sessionStorage.getItem(ASKED_KEY) !== launch.url) {
                    sessionStorage.setItem(ASKED_KEY, launch.url);
                    await open(launch.url);
                }
            })
            .catch((error: unknown) => console.error('[OpenedBackup] Could not watch for files:', error));

        return () => {
            cancelled = true;
            handles.forEach((handle) => void handle.remove());
        };
    }, [receive]);

    // Browsers: files dropped anywhere that did not take them itself.
    useEffect(() => {
        if (getNativePlatform() === 'ios') return;
        const carriesFiles = (event: DragEvent) =>
            !event.defaultPrevented && Boolean(event.dataTransfer?.types.includes('Files'));
        const over = (event: DragEvent) => {
            if (carriesFiles(event)) event.preventDefault();
        };
        const drop = (event: DragEvent) => {
            if (!carriesFiles(event)) return;
            // Without this the browser would leave the app to show the file.
            event.preventDefault();
            void receive(Array.from(event.dataTransfer!.files, (file) => () => file.text()));
        };
        window.addEventListener('dragover', over);
        window.addEventListener('drop', drop);
        return () => {
            window.removeEventListener('dragover', over);
            window.removeEventListener('drop', drop);
        };
    }, [receive]);

    const restore = () => {
        if (!backups.length) return;
        try {
            showRestoreResult(t, together(backups.map(restoreFromBackup)));
        } catch (error) {
            showRestoreError(t, error);
        }
    };

    return (
        <AlertDialog open={backups.length > 0 && hydrated} onOpenChange={(open) => !open && setBackups([])}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {backups.length > 1
                            ? t('openedBackup.title_many', { count: backups.length })
                            : t('openedBackup.title')}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {t(backups.length > 1 ? 'openedBackup.body_many' : 'openedBackup.body')}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>{t('openedBackup.cancel')}</AlertDialogCancel>
                    <AlertDialogAction onClick={restore}>{t('openedBackup.restore')}</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
