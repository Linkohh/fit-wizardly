import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import en from '@/locales/en.json';
import es from '@/locales/es.json';
import LegalPage from './Legal';

function renderLegalAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <LegalPage />
    </MemoryRouter>
  );
}

describe('LegalPage tab deep links', () => {
  it.each([
    ['/legal?tab=privacy', en.legal.tabs.privacy],
    ['/legal?tab=terms', en.legal.tabs.terms],
    ['/legal?tab=disclaimer', en.legal.tabs.medical],
    ['/legal', en.legal.tabs.medical],
    ['/legal?tab=unknown', en.legal.tabs.medical],
    ['/legal#delete-account', en.legal.tabs.privacy],
  ])('%s selects the "%s" tab', (url, expectedTab) => {
    renderLegalAt(url);
    expect(screen.getByRole('tab', { name: expectedTab })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('LegalPage account-deletion anchor (Google Play web deletion URL)', () => {
  const scrollIntoView = vi.fn();

  // jsdom has no scrollIntoView, so install a mock for these tests only.
  const original = Element.prototype.scrollIntoView;

  afterEach(() => {
    scrollIntoView.mockReset();
    Element.prototype.scrollIntoView = original;
  });

  it('/legal?tab=privacy#delete-account scrolls to the "Delete your account" section', () => {
    Element.prototype.scrollIntoView = scrollIntoView;
    renderLegalAt('/legal?tab=privacy#delete-account');

    const heading = screen.getByRole('heading', { name: en.legal.privacy.delete_account.title });
    const section = heading.closest('section');
    expect(section).toHaveAttribute('id', 'delete-account');
    expect(scrollIntoView).toHaveBeenCalled();
    expect(scrollIntoView.mock.contexts).toContain(section);
  });

  it('explains deletion in the app, for guests and by email', () => {
    renderLegalAt('/legal?tab=privacy');
    const section = document.getElementById('delete-account');
    expect(section).not.toBeNull();
    expect(section).toHaveTextContent('Delete account');
    expect(section).toHaveTextContent('Erase data on this device');
    expect(section).toHaveTextContent('Delete my account');
  });

  it('discloses the optional demo transfer and retention in both launch languages', () => {
    renderLegalAt('/legal?tab=privacy');
    expect(screen.getByText(en.legal.privacy.recipients.crossfitos)).toBeVisible();
    for (const locale of [en, es]) {
      const { privacy, terms } = locale.legal;
      expect(privacy.recipients.crossfitos).toContain(locale.exerciseGuide.loadDemo);
      expect(privacy.recipients.crossfitos).toContain('IP');
      expect(privacy.retention.third_parties).toContain('CrossFitOS');
      expect(terms.licence.demos).toContain('CC BY-SA 4.0');
    }
  });

  it('marks the policy as a draft and drops the old "stays on your device" claim', () => {
    renderLegalAt('/legal?tab=privacy');
    expect(screen.getByText(en.legal.draft.title)).toBeInTheDocument();
    expect(screen.queryByText(/100% on your device/i)).not.toBeInTheDocument();
  });

  it('discloses crash reports and usage statistics as separate opt-ins, and deletion handling', () => {
    renderLegalAt('/legal?tab=privacy');
    const recipients = document.getElementById('who-receives-it');
    expect(recipients).toHaveTextContent('Send crash reports');
    expect(recipients).toHaveTextContent('Share anonymous usage statistics');
    expect(recipients).toHaveTextContent('PostHog EU Cloud (Frankfurt, Germany)');
    expect(recipients).not.toHaveTextContent(/PostHog \(planned\)|not switched on yet|coming soon/i);
    expect(document.getElementById('how-long-we-keep-it')).toHaveTextContent('deletion marker');
    // No unfinished statements or internal editing instructions reach readers.
    expect(document.body).not.toHaveTextContent(/pending confirmation|under review/i);
    expect(document.getElementById('consumer-health-data')).toHaveTextContent('We never sell consumer health data');
    expect(document.body).not.toHaveTextContent(/Lincoln confirms|lawyer confirms/);
    expect(document.body.textContent).not.toMatch(/\{\{\w+\}\}/);
  });
});
