import { useEffect, useRef } from 'react';
import { isTypingTarget } from '@/lib/keyboardShortcuts';

// Controls that already do something of their own with Space.
const OWNS_SPACE =
    'button, a[href], video, summary, [role="button"], [role="switch"], [role="slider"], [role="tab"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="option"]';

/** Space plays or pauses media, unless a control or field has the focus. */
export function useSpaceKey(onSpace: () => void, enabled = true): void {
    const latest = useRef(onSpace);
    useEffect(() => {
        latest.current = onSpace;
    });

    useEffect(() => {
        if (!enabled) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== ' ' || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
            if (isTypingTarget(event.target)) return;
            if (event.target instanceof Element && event.target.closest(OWNS_SPACE)) return;
            event.preventDefault();
            latest.current();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [enabled]);
}
