import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSpaceKey } from './useSpaceKey';

function Player({ onSpace, enabled = true }: { onSpace: () => void; enabled?: boolean }) {
    useSpaceKey(onSpace, enabled);
    return (
        <>
            <button type="button">Replay</button>
            <input aria-label="notes" />
        </>
    );
}

describe('useSpaceKey', () => {
    it('runs on Space when nothing else is focused, and stops the page scrolling', () => {
        const toggle = vi.fn();
        render(<Player onSpace={toggle} />);
        expect(fireEvent.keyDown(document.body, { key: ' ' })).toBe(false);
        expect(toggle).toHaveBeenCalledTimes(1);
    });

    it('leaves Space to a focused button or field', () => {
        const toggle = vi.fn();
        render(<Player onSpace={toggle} />);
        fireEvent.keyDown(screen.getByRole('button'), { key: ' ' });
        fireEvent.keyDown(screen.getByRole('textbox'), { key: ' ' });
        expect(toggle).not.toHaveBeenCalled();
    });

    it('does nothing while turned off', () => {
        const toggle = vi.fn();
        render(<Player onSpace={toggle} enabled={false} />);
        fireEvent.keyDown(document.body, { key: ' ' });
        expect(toggle).not.toHaveBeenCalled();
    });
});
