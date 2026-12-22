import '@/lib/i18n';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { healthSyncConsent } from '@/lib/healthConsent';
import { useAuthStore } from '@/stores/authStore';
import { HealthConsentDialog } from './HealthConsentDialog';

const mocks = vi.hoisted(() => ({ updateUser: vi.fn() }));
vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: () => true,
  supabase: { auth: { updateUser: mocks.updateUser } },
}));

const user = (metadata: Record<string, unknown> = {}) => ({ id: 'u1', user_metadata: metadata }) as never;
const signOut = vi.fn(async () => undefined);

describe('HealthConsentDialog', () => {
  beforeEach(() => {
    signOut.mockClear();
    mocks.updateUser.mockReset();
    mocks.updateUser.mockImplementation(async ({ data }) => ({ data: { user: user(data) }, error: null }));
    useAuthStore.setState({ user: user(), isLoading: false, signOut });
  });

  it('does not let you continue until the box is ticked, then saves the agreement', async () => {
    render(<HealthConsentDialog />);
    const next = screen.getByRole('button', { name: 'Turn on backup' });
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(next);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(healthSyncConsent(useAuthStore.getState().user)).not.toBeNull();
  });

  it('shows the privacy policy without leaving or agreeing', () => {
    render(<HealthConsentDialog />);
    fireEvent.click(screen.getByRole('button', { name: 'Privacy Policy' }));
    expect(screen.getByText('Scope and key privacy choices')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Turn on backup' })).toBeDisabled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it('signs out without saving anything on "Not now"', async () => {
    render(<HealthConsentDialog />);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(signOut).toHaveBeenCalled());
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it('stays hidden for guests and for people who already agreed', () => {
    useAuthStore.setState({ user: null });
    const { unmount } = render(<HealthConsentDialog />);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    unmount();
    useAuthStore.setState({ user: user({ health_sync_consent: { version: 1, givenAt: '2026-12-22' } }) });
    render(<HealthConsentDialog />);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
