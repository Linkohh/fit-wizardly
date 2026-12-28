import i18n from '@/lib/i18n';
import { render } from '@testing-library/react';
import { afterAll, describe, expect, it } from 'vitest';
import { PolicySections } from './PolicySections';
import { PRIVACY_SECTIONS, TERMS_SECTIONS } from './policyData';

describe('policy documents', () => {
  afterAll(async () => {
    await i18n.changeLanguage('en');
  });

  it.each(['en', 'es', 'de', 'pt'])('render completely in %s', async (language) => {
    await i18n.changeLanguage(language);
    const { container } = render(<PolicySections sections={[...PRIVACY_SECTIONS, ...TERMS_SECTIONS]} />);
    // No raw translation keys or unfilled placeholders reach a reader.
    expect(container.textContent).not.toMatch(/legal\.(privacy|terms)\.|\{\{\w+\}\}/);
    expect(container).toHaveTextContent('patch.linc@dotmail.com');
    // The 3D guides' file host and both asset licences are disclosed.
    expect(container).toHaveTextContent('Cloudflare');
    expect(container).toHaveTextContent('devteamdrew');
  });
});
