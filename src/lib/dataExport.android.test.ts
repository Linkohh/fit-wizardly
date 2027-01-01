import { describe, expect, it, vi } from 'vitest';
import { saveToFolder } from '@/lib/desktop';
import { downloadUserDataExport } from './dataExport';

vi.mock('@/lib/platform', async (original) => ({
    ...(await original<typeof import('@/lib/platform')>()),
    isNativeApp: () => true,
    getNativePlatform: () => 'android',
}));
vi.mock('@/lib/desktop', () => ({ saveToFolder: vi.fn(async () => false) }));

describe('saving a backup on Android', () => {
    it('asks where to keep it, and reports when nothing was saved', async () => {
        expect(await downloadUserDataExport(new Date('2026-12-29T13:00:00Z'))).toBe(false);
        const [name, text] = vi.mocked(saveToFolder).mock.calls[0];
        expect(name).toBe('fitwizard-backup-2026-12-29.json');
        expect(JSON.parse(text)).toHaveProperty('exportVersion');
    });
});
