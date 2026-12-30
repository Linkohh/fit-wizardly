import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { Copy } from 'lucide-react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RightClickMenu } from './RightClickMenu';

const action = (label: string) => [{ label, icon: Copy, run: vi.fn() }];

/** An exercise row inside a workout day: both have a menu. */
function Nested() {
    return (
        <RightClickMenu actions={action('Copy workout')}>
            <div>
                <p>Day</p>
                <RightClickMenu actions={action('Copy name')}>
                    <p>Exercise</p>
                </RightClickMenu>
            </div>
        </RightClickMenu>
    );
}

const holdFinger = (element: Element) => {
    const down = createEvent.pointerDown(element);
    Object.defineProperty(down, 'pointerType', { value: 'touch' });
    fireEvent(element, down);
    act(() => void vi.advanceTimersByTime(1000));
};
const items = () => screen.queryAllByRole('menuitem', { hidden: true }).map((item) => item.textContent);

describe('a long press with menus inside menus', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('opens only the menu of what is under the finger', () => {
        render(<Nested />);
        holdFinger(screen.getByText('Exercise'));
        expect(items()).toEqual(['Copy name']);
    });

    it('still opens the outer menu away from the inner one', () => {
        render(<Nested />);
        holdFinger(screen.getByText('Day'));
        expect(items()).toEqual(['Copy workout']);
    });
});
