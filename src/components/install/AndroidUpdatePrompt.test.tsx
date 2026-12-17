import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { CONSENT_RESOLVED_EVENT, CONSENT_STORAGE_KEY } from '@/lib/consent';
import { useAuthStore } from '@/stores/authStore';
import { AndroidUpdateCheck } from './AndroidUpdateCheck';
import AndroidUpdatePrompt from './AndroidUpdatePrompt';
import { parsePreviewBuild } from './androidPreview';

const native = vi.hoisted(() => ({
  getInfo: vi.fn(async () => ({ build: '12' })),
  remove: vi.fn(async () => undefined),
  change: undefined as ((event: { isActive: boolean }) => void) | undefined,
}));

vi.mock('@capacitor/app', () => ({
  App: {
    getInfo: native.getInfo,
    addListener: async (name: string, callback: typeof native.change) => {
      if (name === 'appStateChange') native.change = callback;
      return { remove: native.remove };
    },
  },
}));

const release = {
  tag_name: 'android-preview-b',
  prerelease: true,
  draft: false,
  body: 'Android build 13\n\nSome release notes',
  assets: [
    {
      name: 'FitWizard-preview_b.apk',
      state: 'uploaded',
      browser_download_url: 'https://untrusted.test',
    },
  ],
};

const request = vi.fn<typeof fetch>();

function renderPrompt(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AndroidUpdatePrompt />
    </MemoryRouter>,
  );
}

describe('Android preview update checks', () => {
  beforeEach(() => {
    localStorage.setItem(CONSENT_STORAGE_KEY, 'true');
    useAuthStore.setState({ isLoading: false, showAuthModal: false });
    vi.stubGlobal('fetch', request.mockResolvedValue(Response.json(release)));
  });

  afterEach(() => {
    localStorage.removeItem(CONSENT_STORAGE_KEY);
    localStorage.removeItem('fitwizard-android-update-dismissed');
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('checks immediately after Later and offers the trusted download inline', async () => {
    renderPrompt('/profile');
    fireEvent.click(await screen.findByRole('button', { name: 'Later' }));
    request.mockResolvedValueOnce(Response.json(release));
    render(<AndroidUpdateCheck />);
    fireEvent.click(screen.getByRole('button', { name: 'Check for Updates' }));
    expect(await screen.findByRole('link', { name: 'Update now' })).toHaveAttribute(
      'href',
      'https://github.com/Linkohh/fit-wizardly/releases/download/android-preview-b/FitWizard-preview_b.apk',
    );
    expect(screen.getByRole('status')).toHaveTextContent('Preview build 13');
    expect(request).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('reports a current build and prevents repeated taps during a check', async () => {
    native.getInfo.mockResolvedValueOnce({ build: '13' });
    render(<AndroidUpdateCheck />);
    const button = screen.getByRole('button', { name: 'Check for Updates' });
    fireEvent.click(button);
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(await screen.findByText('FitWizard is up to date.')).toBeVisible();
    expect(request).toHaveBeenCalledTimes(1);
    expect(button).toBeEnabled();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('allows retry after a failed check and distinguishes an incomplete release from current', async () => {
    request.mockRejectedValueOnce(new TypeError('Offline'))
      .mockResolvedValueOnce(Response.json({ ...release, assets: [] }));
    render(<AndroidUpdateCheck />);
    const button = screen.getByRole('button', { name: 'Check for Updates' });
    for (let attempt = 0; attempt < 2; attempt++) {
      fireEvent.click(button);
      expect(await screen.findByText(/Couldn’t check for updates/)).toBeVisible();
      expect(screen.queryByRole('link')).toBeNull();
      expect(button).toBeEnabled();
    }
    fireEvent.click(button);
    expect(await screen.findByRole('link', { name: 'Update now' })).toBeVisible();
  });

  it('releases the button if the native version lookup never completes', async () => {
    vi.useFakeTimers();
    native.getInfo.mockImplementationOnce(() => new Promise(() => {}));
    render(<AndroidUpdateCheck />);
    const button = screen.getByRole('button', { name: 'Check for Updates' });
    fireEvent.click(button);
    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(button).toBeEnabled();
    expect(screen.getByRole('status')).toHaveTextContent(/Couldn’t check for updates/);
    expect(request).not.toHaveBeenCalled();
  });

  it('waits for consent and cancels a pending manual check on unmount', async () => {
    localStorage.removeItem(CONSENT_STORAGE_KEY);
    request.mockImplementationOnce(() => new Promise(() => {}));
    const view = render(<AndroidUpdateCheck />);
    expect(screen.queryByRole('button')).toBeNull();
    act(() => {
      localStorage.setItem(CONSENT_STORAGE_KEY, 'true');
      window.dispatchEvent(new Event(CONSENT_RESOLVED_EVENT));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Check for Updates' }));
    });
    const signal = request.mock.calls[0]?.[1]?.signal;
    view.unmount();
    expect(signal?.aborted).toBe(true);
  });

  it('links to the fixed download URL only when a new build is available', async () => {
    renderPrompt();
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Preview build 13');
    expect(screen.getByRole('link', { name: 'Update now' })).toHaveAttribute(
      'href',
      'https://github.com/Linkohh/fit-wizardly/releases/download/android-preview-b/FitWizard-preview_b.apk',
    );
    expect(request).toHaveBeenCalledWith(
      'https://api.github.com/repos/Linkohh/fit-wizardly/releases/tags/android-preview-b',
      expect.objectContaining({ credentials: 'omit' }),
    );
  });

  it('waits for consent and for authentication to close', async () => {
    localStorage.removeItem(CONSENT_STORAGE_KEY);
    useAuthStore.setState({ showAuthModal: true });
    renderPrompt();
    expect(request).not.toHaveBeenCalled();
    await act(async () => {
      localStorage.setItem(CONSENT_STORAGE_KEY, 'true');
      window.dispatchEvent(new Event(CONSENT_RESOLVED_EVENT));
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    act(() => useAuthStore.setState({ showAuthModal: false }));
    expect(await screen.findByRole('alertdialog')).toBeVisible();
  });

  it('avoids interrupting a workout', async () => {
    renderPrompt('/workout/plan/1');
    await act(async () => {});
    expect(request).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('throttles resumes and remembers Later for the same build', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(0);
    renderPrompt();
    fireEvent.click(await screen.findByRole('button', { name: 'Later' }));
    native.change?.({ isActive: true });
    expect(request).toHaveBeenCalledTimes(1);
    clock.mockReturnValue(15 * 60_000);
    request.mockResolvedValueOnce(Response.json(release));
    await act(async () => native.change?.({ isActive: true }));
    expect(request).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    clock.mockReturnValue(30 * 60_000);
    request.mockResolvedValueOnce(Response.json({ ...release, body: 'Android build 14' }));
    await act(async () => native.change?.({ isActive: true }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Preview build 14');
  });

  it('stays hidden after the app is closed and reopened, until a newer build', async () => {
    request.mockImplementation(async () => Response.json(release));
    const first = renderPrompt();
    fireEvent.click(await screen.findByRole('button', { name: 'Later' }));
    first.unmount();

    // Swiping the app away ends the process, so everything held in memory is gone.
    renderPrompt();
    await act(async () => {});
    expect(request).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alertdialog')).toBeNull();

    cleanup();
    request.mockImplementation(async () => Response.json({ ...release, body: 'Android build 14' }));
    renderPrompt();
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Preview build 14');
  });

  it('does not remember a dismissal when the tester taps Update now', async () => {
    request.mockImplementation(async () => Response.json(release));
    const first = renderPrompt();
    // jsdom can't download a file, so stop the navigation after React has handled the click.
    // A listener on the link itself would run first and stop Radix from closing the dialog.
    const stopNavigation = (event: Event) => event.preventDefault();
    document.addEventListener('click', stopNavigation);
    fireEvent.click(await screen.findByRole('link', { name: 'Update now' }));
    document.removeEventListener('click', stopNavigation);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    first.unmount();

    renderPrompt();
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Preview build 13');
  });

  it('still prompts when saved storage is unreadable', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => {
      if (key === 'fitwizard-android-update-dismissed') throw new Error('blocked');
      return key === CONSENT_STORAGE_KEY ? 'true' : null;
    });
    renderPrompt();
    expect(await screen.findByRole('alertdialog')).toBeVisible();
  });

  it.each(['13', '14', 'invalid'])('stays quiet for installed build %s', async (build) => {
    native.getInfo.mockResolvedValueOnce({ build });
    renderPrompt();
    await act(async () => {});
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('fails quietly on a rate limit and cleans up the native listener', async () => {
    request.mockResolvedValueOnce(new Response(null, { status: 403 }));
    const view = renderPrompt();
    await act(async () => {});
    expect(screen.queryByRole('alertdialog')).toBeNull();
    const signal = request.mock.calls[0]?.[1]?.signal;
    await act(async () => view.unmount());
    expect(signal?.aborted).toBe(true);
    expect(native.remove).toHaveBeenCalled();
  });

  it.each([
    { tag_name: 'other' },
    { prerelease: false },
    { draft: true },
    { assets: [] },
    { assets: [{ name: 'FitWizard-preview_b.apk', state: 'new' }] },
    { body: 'Notes\nAndroid build 15' },
    { body: 'Android build 15x' },
    { body: 'Android build 99999999999999999999' },
  ])('ignores incomplete or unrelated release metadata %j', (changes) => {
    expect(parsePreviewBuild({ ...release, ...changes })).toBeNull();
  });
});
