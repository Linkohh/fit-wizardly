import { act, render, screen } from '@testing-library/react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getNativePlatform } from '@/lib/platform';
import { useAppLinks } from './useAppLinks';

const app = vi.hoisted(() => ({
    launchUrl: '' as string,
    onOpen: null as null | ((event: { url: string }) => void),
    remove: vi.fn(async () => undefined),
}));

vi.mock('@capacitor/app', () => ({
    App: {
        getLaunchUrl: async () => (app.launchUrl ? { url: app.launchUrl } : undefined),
        addListener: async (_: string, listener: (event: { url: string }) => void) => {
            app.onOpen = listener;
            return { remove: app.remove };
        },
    },
}));
vi.mock('@/lib/platform', async (original) => ({
    ...(await original<typeof import('@/lib/platform')>()),
    getNativePlatform: vi.fn(() => 'android'),
}));

const link = 'https://fitswizardbeta.vercel.app/history';

function Screen() {
    useAppLinks();
    return <p>{useLocation().pathname}</p>;
}
const start = () =>
    render(
        <BrowserRouter>
            <Screen />
        </BrowserRouter>,
    );

describe('opening the app from a web link', () => {
    beforeEach(() => {
        window.history.replaceState(null, '', '/');
        sessionStorage.clear();
        app.launchUrl = '';
        app.onOpen = null;
        app.remove.mockClear();
        vi.mocked(getNativePlatform).mockReturnValue('android');
    });

    it('goes to the linked screen', async () => {
        app.launchUrl = link;
        start();
        expect(await screen.findByText('/history')).toBeInTheDocument();
    });

    it('works while the app is already running', async () => {
        start();
        await vi.waitFor(() => expect(app.onOpen).not.toBeNull());
        act(() => app.onOpen!({ url: link }));
        expect(screen.getByText('/history')).toBeInTheDocument();
    });

    it('is followed once when Android reports it twice', async () => {
        const push = vi.spyOn(window.history, 'pushState');
        app.launchUrl = link;
        start();
        await screen.findByText('/history');
        act(() => app.onOpen!({ url: link }));
        expect(push).toHaveBeenCalledTimes(1);
        push.mockRestore();
    });

    it('is not followed again after the screen reloads', async () => {
        app.launchUrl = link;
        const first = start();
        await screen.findByText('/history');
        first.unmount();
        window.history.replaceState(null, '', '/plan');
        app.onOpen = null;

        start();
        await vi.waitFor(() => expect(app.onOpen).not.toBeNull());
        await act(async () => undefined);
        expect(screen.getByText('/plan')).toBeInTheDocument();
    });

    it('leaves other addresses alone', async () => {
        app.launchUrl = 'content://files/fitwizard-backup.json';
        start();
        await vi.waitFor(() => expect(app.onOpen).not.toBeNull());
        await act(async () => undefined);
        expect(screen.getByText('/')).toBeInTheDocument();
    });

    it('does nothing in a browser', async () => {
        vi.mocked(getNativePlatform).mockReturnValue('web');
        app.launchUrl = link;
        start();
        await act(async () => undefined);
        expect(app.onOpen).toBeNull();
    });
});
