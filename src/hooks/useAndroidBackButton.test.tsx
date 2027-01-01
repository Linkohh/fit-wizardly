import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Copy } from 'lucide-react';
import { RightClickMenu } from '@/components/common/RightClickMenu';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ANDROID_BACK_EVENT } from '@/lib/androidBack';
import { useAndroidBackButton } from './useAndroidBackButton';

const mocks = vi.hoisted(() => ({
  platform: 'android' as 'android' | 'ios' | 'web',
  backHandler: null as null | (() => void),
  minimizeApp: vi.fn(async () => undefined),
  addListener: vi.fn(),
}));

vi.mock('@/lib/platform', () => ({
  getNativePlatform: () => mocks.platform,
}));

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: mocks.addListener,
    minimizeApp: mocks.minimizeApp,
  },
}));

function Harness() {
  useAndroidBackButton();
  return <div data-testid="path">{useLocation().pathname}</div>;
}

function renderAt(entries: string[]) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Harness />
    </MemoryRouter>
  );
}

async function pressBack() {
  await waitFor(() => expect(mocks.backHandler).not.toBeNull());
  act(() => mocks.backHandler?.());
}

describe('useAndroidBackButton', () => {
  beforeEach(() => {
    mocks.platform = 'android';
    mocks.backHandler = null;
    mocks.minimizeApp.mockClear();
    mocks.addListener.mockReset();
    mocks.addListener.mockImplementation(async (_event: string, handler: () => void) => {
      mocks.backHandler = handler;
      return { remove: vi.fn(async () => undefined) };
    });
  });

  it('lets the open reader consume Back before routing or minimizing', async () => {
    renderAt(['/profile', '/legal']);
    window.addEventListener(ANDROID_BACK_EVENT, event => event.preventDefault(), { once: true });
    await pressBack();
    expect(screen.getByTestId('path')).toHaveTextContent('/legal');
    expect(mocks.minimizeApp).not.toHaveBeenCalled();
    await pressBack();
    expect(screen.getByTestId('path')).toHaveTextContent('/profile');
  });

  it('closes an open menu instead of leaving the screen', async () => {
    render(
      <MemoryRouter initialEntries={['/profile', '/plan']} initialIndex={1}>
        <Harness />
        <RightClickMenu actions={[{ label: 'Copy name', icon: Copy, run: vi.fn() }]}>
          <p>Exercise</p>
        </RightClickMenu>
      </MemoryRouter>
    );
    fireEvent.contextMenu(screen.getByText('Exercise'));
    expect(screen.getByRole('menuitem')).toBeInTheDocument();

    await pressBack();

    await waitFor(() => expect(screen.queryByRole('menuitem')).toBeNull());
    expect(screen.getByTestId('path')).toHaveTextContent('/plan');
    await pressBack();
    expect(screen.getByTestId('path')).toHaveTextContent('/profile');
  });

  it('closes a pop-up window instead of leaving the screen', async () => {
    render(
      <MemoryRouter initialEntries={['/profile', '/plan']} initialIndex={1}>
        <Harness />
        <Dialog defaultOpen>
          <DialogContent>
            <DialogTitle>Calculator</DialogTitle>
            <DialogDescription>One rep max</DialogDescription>
          </DialogContent>
        </Dialog>
      </MemoryRouter>
    );
    await screen.findByRole('dialog');

    await pressBack();

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('path', { hidden: true } as never)).toHaveTextContent('/plan');
    await pressBack();
    expect(screen.getByTestId('path')).toHaveTextContent('/profile');
  });

  it('still leaves when a pop-up window refuses to close', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Harness />
        <Dialog defaultOpen>
          <DialogContent onEscapeKeyDown={event => event.preventDefault()}>
            <DialogTitle>Terms</DialogTitle>
            <DialogDescription>Please accept</DialogDescription>
          </DialogContent>
        </Dialog>
      </MemoryRouter>
    );
    await screen.findByRole('dialog');

    await pressBack();

    await waitFor(() => expect(mocks.minimizeApp).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('steps back through in-app history', async () => {
    renderAt(['/profile', '/legal']);
    await pressBack();
    expect(screen.getByTestId('path')).toHaveTextContent('/profile');
  });

  it('goes home from the first in-app page instead of closing the app', async () => {
    renderAt(['/legal']);
    await pressBack();
    expect(screen.getByTestId('path')).toHaveTextContent('/');
  });

  it('minimizes the app from Home', async () => {
    renderAt(['/']);
    await pressBack();
    expect(mocks.minimizeApp).toHaveBeenCalledTimes(1);
  });

  it('does nothing outside Android', async () => {
    mocks.platform = 'ios';
    renderAt(['/profile', '/legal']);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mocks.addListener).not.toHaveBeenCalled();
  });
});
