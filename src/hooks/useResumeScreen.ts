import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getNativePlatform } from '@/lib/platform';
import { readLastScreen, saveLastScreen } from '@/lib/resumeRoute';

/**
 * Android may close the app while it is in the background. When it starts
 * again at Home shortly after, go back to the screen that was open.
 */
export function useResumeScreen(): void {
    const navigate = useNavigate();
    const { pathname, search } = useLocation();
    const started = useRef(false);
    const current = useRef('/');

    // Declared first: it has to read before the effect below writes.
    useEffect(() => {
        if (started.current) return;
        started.current = true;
        if (getNativePlatform() !== 'android' || pathname !== '/') return;
        const last = readLastScreen();
        if (last) navigate(last);
    }, [navigate, pathname]);

    useEffect(() => {
        if (getNativePlatform() !== 'android') return;
        current.current = pathname + search;
        saveLastScreen(current.current);
    }, [pathname, search]);

    // The half hour counts from when the app was left, not from the last tap.
    useEffect(() => {
        if (getNativePlatform() !== 'android') return;
        const onHidden = () => {
            if (document.visibilityState === 'hidden') saveLastScreen(current.current);
        };
        document.addEventListener('visibilitychange', onHidden);
        return () => document.removeEventListener('visibilitychange', onHidden);
    }, []);
}
