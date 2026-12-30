import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { restoreFromBackup } from '@/lib/dataImport';
import { readOpenedFile } from '@/lib/desktop';
import { getNativePlatform } from '@/lib/platform';
import { USER_DATA_EXPORT_VERSION } from '@/lib/dataExport';
import { OpenedBackup } from './OpenedBackup';

const app = vi.hoisted(() => ({
    launchUrl: '' as string,
    onOpen: null as null | ((event: { url: string }) => void),
    onDrop: null as null | ((texts: string[]) => void),
}));

vi.mock('@capacitor/app', () => ({
    App: {
        getLaunchUrl: async () => (app.launchUrl ? { url: app.launchUrl } : undefined),
        addListener: async (_: string, listener: (event: { url: string }) => void) => {
            app.onOpen = listener;
            return { remove: async () => undefined };
        },
    },
}));
vi.mock('@/lib/platform', async (original) => ({
    ...(await original<typeof import('@/lib/platform')>()),
    getNativePlatform: vi.fn(() => 'android'),
}));
vi.mock('@/lib/desktop', () => ({
    readOpenedFile: vi.fn(),
    onFilesDropped: async (listener: (texts: string[]) => void) => {
        app.onDrop = listener;
        return { remove: async () => undefined };
    },
}));
vi.mock('@/lib/dataImport', async (original) => ({
    ...(await original<typeof import('@/lib/dataImport')>()),
    restoreFromBackup: vi.fn(() => ({ added: { workoutLogs: 2 }, skipped: 0, total: 2 })),
}));
vi.mock('@/hooks/useStoresHydrated', () => ({ useStoresHydrated: () => true }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const backup = JSON.stringify({ exportVersion: USER_DATA_EXPORT_VERSION, exportedAt: '2026-12-29T13:00:00.000Z', data: {} });

describe('a backup opened from the Files app', () => {
    beforeEach(() => {
        sessionStorage.clear();
        vi.clearAllMocks();
        app.launchUrl = 'content://files/fitwizard-backup.json';
        app.onOpen = null;
        app.onDrop = null;
        vi.mocked(getNativePlatform).mockReturnValue('android');
        vi.mocked(readOpenedFile).mockResolvedValue(backup);
    });

    it('is only restored after the user agrees', async () => {
        render(<OpenedBackup />);
        const restore = await screen.findByRole('button', { name: 'Restore' });
        expect(restoreFromBackup).not.toHaveBeenCalled();

        fireEvent.click(restore);

        expect(restoreFromBackup).toHaveBeenCalledTimes(1);
        expect(toast.success).toHaveBeenCalled();
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('is left alone when the user says no', async () => {
        render(<OpenedBackup />);
        fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
        expect(restoreFromBackup).not.toHaveBeenCalled();
    });

    it('that is some other file is refused without asking', async () => {
        vi.mocked(readOpenedFile).mockResolvedValue('{"hello":1}');
        render(<OpenedBackup />);
        await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('That file is not a FitWizard backup.'));
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('can arrive while the app is running', async () => {
        app.launchUrl = '';
        render(<OpenedBackup />);
        await vi.waitFor(() => expect(app.onOpen).not.toBeNull());

        await act(async () => app.onOpen!({ url: 'content://files/other.json' }));

        expect(readOpenedFile).toHaveBeenCalledWith('content://files/other.json');
        expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    });

    it('ignores links that are not files', async () => {
        app.launchUrl = 'https://example.com/';
        render(<OpenedBackup />);
        await vi.waitFor(() => expect(app.onOpen).not.toBeNull());
        expect(readOpenedFile).not.toHaveBeenCalled();
    });
});

const file = (name: string, text: string) => ({ name, type: '', size: text.length, text: async () => text });
const dropOnWindow = (files: ReturnType<typeof file>[]) => fireEvent.drop(window, { dataTransfer: { types: ['Files'], files } });

describe('backup files dropped onto the app', () => {
    beforeEach(() => {
        sessionStorage.clear();
        vi.clearAllMocks();
        app.launchUrl = '';
        app.onDrop = null;
        vi.mocked(getNativePlatform).mockReturnValue('web');
    });

    it('are restored together after one question', async () => {
        render(<OpenedBackup />);
        await act(async () => void dropOnWindow([file('monday.json', backup), file('friday.json', backup)]));

        expect(screen.getByRole('alertdialog')).toHaveTextContent('Restore 2 backups?');
        expect(screen.getByRole('alertdialog')).toHaveTextContent('What is in the files is added');
        fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
        expect(restoreFromBackup).toHaveBeenCalledTimes(2);
        expect(toast.success).toHaveBeenCalledTimes(1);
    });

    it('are refused when they are not backups', async () => {
        render(<OpenedBackup />);
        await act(async () => void dropOnWindow([file('photo.png', 'x')]));

        expect(toast.error).toHaveBeenCalled();
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('are left to a drop area that took them itself', async () => {
        render(<OpenedBackup />);
        const event = createEvent.drop(window, { dataTransfer: { types: ['Files'], files: [file('a.json', backup)] } });
        event.preventDefault();
        await act(async () => void fireEvent(window, event));
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('arrive from another app on Android', async () => {
        vi.mocked(getNativePlatform).mockReturnValue('android');
        render(<OpenedBackup />);
        await vi.waitFor(() => expect(app.onDrop).not.toBeNull());

        await act(async () => app.onDrop!([backup]));

        expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    });
});
