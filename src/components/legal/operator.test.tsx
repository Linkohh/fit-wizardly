import '@/lib/i18n';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OPERATOR, isPolicyPublished } from '@/lib/operator';
import { DraftNotice, PolicySections } from './PolicySections';
import { PRIVACY_SECTIONS, TERMS_SECTIONS } from './policyData';

const blank = { ...OPERATOR };
const filled = {
  legalName: 'Example Fitness LLC',
  address: '1 Example Street',
  email: 'support@example.com',
  governingLaw: 'the State of Example',
  effectiveDate: '2027-01-15',
  legallyReviewed: true,
};

describe('operator details', () => {
  afterEach(() => {
    Object.assign(OPERATOR, blank);
  });

  it('keeps the draft notice until every fact is filled in and reviewed', () => {
    expect(isPolicyPublished(filled)).toBe(true);
    expect(isPolicyPublished({ ...filled, email: '' })).toBe(false);
    expect(isPolicyPublished({ ...filled, legallyReviewed: false })).toBe(false);
  });

  it('puts the filled-in facts into both documents', () => {
    Object.assign(OPERATOR, filled);
    const { container } = render(
      <>
        <DraftNotice />
        <PolicySections sections={[...PRIVACY_SECTIONS, ...TERMS_SECTIONS]} />
      </>,
    );
    expect(container).toHaveTextContent('Example Fitness LLC, 1 Example Street');
    expect(container).toHaveTextContent('support@example.com');
    expect(container).toHaveTextContent('the laws of the State of Example');
    expect(container).not.toHaveTextContent('pending confirmation. These Terms');
    expect(screen.queryByText('Draft for review')).not.toBeInTheDocument();
    expect(screen.getByText(/2027-01-15/)).toBeInTheDocument();
  });

  it('shows the draft notice while blank', () => {
    render(<DraftNotice />);
    expect(screen.getByText('Draft for review')).toBeInTheDocument();
  });
});
