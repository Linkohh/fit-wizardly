import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as platform from '@/lib/platform';
import { resetShareForTests } from '@/hooks/useShare';
import { downloadUserDataExport } from './dataExport';

const plugins = vi.hoisted(() => ({
    share: vi.fn(),
    writeFile: vi.fn(),
}));

vi.mock('@capacitor/share', () => ({ Share: { share: plugins.share } }));
vi.mock('@capacitor/filesystem', () => ({
    Filesystem: { writeFile: plugins.writeFile },
    Directory: { Cache: 'CACHE' },
}));

const NOW = new Date('2026-12-14T12:00:00Z');

describe('backup export in the native app', () => {
    beforeEach(() => {
        resetShareForTests();
        vi.clearAllMocks();
        vi.spyOn(platform, 'isNativeApp').mockReturnValue(true);
        plugins.writeFile.mockResolvedValue({ uri: 'file:///cache/share/backup.json' });
        plugins.share.mockResolvedValue({});
    });

    afterEach(() => vi.restoreAllMocks());

    it('writes the backup to the cache and opens the share sheet', async () => {
        await expect(downloadUserDataExport(NOW)).resolves.toBe(true);

        expect(plugins.writeFile).toHaveBeenCalledWith(
            expect.objectContaining({ path: 'share/fitwizard-backup-2026-12-14.json', directory: 'CACHE' }),
        );
        expect(plugins.share).toHaveBeenCalledWith(
            expect.objectContaining({ files: ['file:///cache/share/backup.json'] }),
        );
    });

    it('reports failure when the share sheet is closed', async () => {
        plugins.share.mockRejectedValue(new Error('Share canceled'));

        await expect(downloadUserDataExport(NOW)).resolves.toBe(false);
    });
});
