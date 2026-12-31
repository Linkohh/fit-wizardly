import { useEffect, useRef } from 'react';
import { getNativePlatform } from '@/lib/platform';

/**
 * Puts the cursor in a screen's first text field when a mouse or trackpad is
 * there, so typing can start at once. Touch screens are left alone: focusing
 * would pop the keyboard up. So is the iPhone app, whose web view opens the
 * keyboard for any focus.
 */
export function useDesktopAutoFocus<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    useEffect(() => {
        if (getNativePlatform() === 'ios') return;
        if (window.matchMedia?.('(any-hover: hover) and (any-pointer: fine)').matches) {
            ref.current?.focus({ preventScroll: true });
        }
    }, []);
    return ref;
}
