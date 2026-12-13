import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { CONSENT_RESOLVED_EVENT, CONSENT_STORAGE_KEY } from '@/lib/consent';
import { useAuthStore } from '@/stores/authStore';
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
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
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
