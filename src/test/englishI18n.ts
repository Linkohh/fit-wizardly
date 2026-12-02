import en from '@/locales/en.json';

/**
 * Test helper: translate with the real English strings, so a test can assert on
 * the words a user would read. Supports {{name}} interpolation and defaultValue.
 *
 * Usage in a test file:
 *   vi.mock('react-i18next', async () => (await import('@/test/englishI18n')).reactI18nextMock);
 */
function lookup(key: string): string | undefined {
  let node: unknown = en;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

export function englishT(key: string, options?: Record<string, unknown>): string {
  const template = lookup(key) ?? (typeof options?.defaultValue === 'string' ? options.defaultValue : key);
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, name: string) =>
    options && name in options ? String(options[name]) : `{{${name}}}`
  );
}

/** <Trans> in tests: the translated text with {{values}} filled in and <1>tags</1> removed. */
function Trans({ i18nKey, values }: { i18nKey: string; values?: Record<string, unknown> }) {
  return englishT(i18nKey, values).replace(/<\/?\d+>/g, '');
}

export const reactI18nextMock = {
  useTranslation: () => ({ t: englishT, i18n: { language: 'en' } }),
  Trans,
};
