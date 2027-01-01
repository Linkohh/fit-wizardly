import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { OPEN_COMMANDS_EVENT, OPEN_SHORTCUTS_EVENT } from '@/lib/keyboardShortcuts';
import { KeyboardShortcuts } from './KeyboardShortcuts';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string, fallback?: unknown) => (typeof fallback === 'string' ? fallback : key) }),
}));

function At() {
    return <p data-testid="at">{useLocation().pathname}</p>;
}

const renderWith = (children?: React.ReactNode) =>
    render(
        <MemoryRouter>
            <KeyboardShortcuts />
            <At />
            {children}
        </MemoryRouter>,
    );

describe('KeyboardShortcuts', () => {
    it.each([
        ['Digit1', '/'],
        ['Digit2', '/wizard'],
        ['Digit4', '/exercises'],
    ])('Alt+%s goes to %s', (code, path) => {
        renderWith();
        fireEvent.keyDown(document.body, { code: 'Digit5', altKey: true });
        fireEvent.keyDown(document.body, { code, altKey: true });
        expect(screen.getByTestId('at')).toHaveTextContent(path);
    });

    it('leaves keys alone while typing', () => {
        renderWith(<input aria-label="notes" />);
        const field = screen.getByLabelText('notes');
        const allowed = fireEvent.keyDown(field, { key: '/' });
        fireEvent.keyDown(field, { code: 'Digit4', altKey: true });
        expect(allowed).toBe(true);
        expect(screen.getByTestId('at')).toHaveTextContent(/^\/$/);
    });

    it('still changes screens from a search field, which takes the focus on a desktop', () => {
        renderWith(<input type="search" aria-label="find" />);
        fireEvent.keyDown(screen.getByLabelText('find'), { code: 'Digit4', altKey: true });
        expect(screen.getByTestId('at')).toHaveTextContent('/exercises');
    });

    it('puts the cursor in the search field on this screen with /', () => {
        renderWith(<input type="search" aria-label="find" />);
        fireEvent.keyDown(document.body, { key: '/' });
        expect(screen.getByLabelText('find')).toHaveFocus();
    });

    it('opens search and commands with / when the screen has no search', () => {
        const opened = vi.fn();
        window.addEventListener(OPEN_COMMANDS_EVENT, opened);
        renderWith();
        fireEvent.keyDown(document.body, { key: '/' });
        window.removeEventListener(OPEN_COMMANDS_EVENT, opened);
        expect(opened).toHaveBeenCalledTimes(1);
    });

    it('lists the shortcuts with ?', () => {
        renderWith();
        expect(screen.queryByRole('dialog')).toBeNull();
        fireEvent.keyDown(document.body, { key: '?' });
        expect(screen.getByRole('dialog')).toHaveTextContent('Keyboard shortcuts');
    });

    it('lists the shortcuts when asked from the command list', () => {
        renderWith();
        act(() => void window.dispatchEvent(new Event(OPEN_SHORTCUTS_EVENT)));
        expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('does not change screens behind an open dialog', () => {
        renderWith(<div role="dialog" aria-label="swap" />);
        fireEvent.keyDown(document.body, { code: 'Digit4', altKey: true });
        expect(screen.getByTestId('at')).toHaveTextContent(/^\/$/);
    });
});
