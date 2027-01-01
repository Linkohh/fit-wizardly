import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { appLinkPath } from '@/lib/appLinks';
import { getNativePlatform } from '@/lib/platform';

/** The link the app was started with; a reload must not jump back to it. */
const FOLLOWED_KEY = 'fitwizard-followed-link';

/** Android: opens the screen a web link points to. */
export function useAppLinks(): void {
    const navigate = useNavigate();
    // The router hands out a new function on every screen change.
    const go = useRef(navigate);
    useEffect(() => {
        go.current = navigate;
    }, [navigate]);

    useEffect(() => {
        if (getNativePlatform() !== 'android') return;
        let cancelled = false;
        let handle: { remove: () => Promise<void> } | undefined;

        const open = (url: string) => {
            const path = appLinkPath(url);
            const { pathname, search, hash } = window.location;
            if (path && path !== `${pathname}${search}${hash}`) go.current(path);
        };

        void import('@capacitor/app')
            .then(async ({ App }) => {
                const added = await App.addListener('appUrlOpen', ({ url }) => open(url));
                if (cancelled) return void added.remove();
                handle = added;
                const launch = await App.getLaunchUrl();
                if (!cancelled && launch?.url && sessionStorage.getItem(FOLLOWED_KEY) !== launch.url) {
                    sessionStorage.setItem(FOLLOWED_KEY, launch.url);
                    open(launch.url);
                }
            })
            .catch((error: unknown) => console.error('[useAppLinks] Could not watch for links:', error));

        return () => {
            cancelled = true;
            void handle?.remove();
        };
    }, []);
}
