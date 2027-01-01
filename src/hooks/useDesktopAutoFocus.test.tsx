import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getNativePlatform } from '@/lib/platform';
import { useDesktopAutoFocus } from './useDesktopAutoFocus';

vi.mock('@/lib/platform', () => ({ getNativePlatform: vi.fn(() => 'web') }));

function Search() {
    return <input ref={useDesktopAutoFocus<HTMLInputElement>()} aria-label="search" />;
}

const withMouse = (matches: boolean) => vi.stubGlobal('matchMedia', () => ({ matches }));

describe('useDesktopAutoFocus', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('lets you type straight away when there is a mouse or trackpad', () => {
        withMouse(true);
        render(<Search />);
        expect(screen.getByLabelText('search')).toHaveFocus();
    });

    // The iPhone app opens its keyboard for any focus, whatever the pointer looks like.
    it('leaves the iPhone app alone', () => {
        withMouse(true);
        vi.mocked(getNativePlatform).mockReturnValueOnce('ios');
        render(<Search />);
        expect(screen.getByLabelText('search')).not.toHaveFocus();
    });

    it('leaves touch screens alone, so no keyboard pops up', () => {
        withMouse(false);
        render(<Search />);
        expect(screen.getByLabelText('search')).not.toHaveFocus();
    });
});
