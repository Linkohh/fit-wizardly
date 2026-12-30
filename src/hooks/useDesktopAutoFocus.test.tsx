import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDesktopAutoFocus } from './useDesktopAutoFocus';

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

    it('leaves touch screens alone, so no keyboard pops up', () => {
        withMouse(false);
        render(<Search />);
        expect(screen.getByLabelText('search')).not.toHaveFocus();
    });
});
