import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n, {
  AVAILABLE_LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  LAUNCH_LANGUAGES,
  changeLanguage,
  getInitialLanguage,
  syncDocumentLanguage,
} from '@/lib/i18n';

describe('launch languages (decision D3)', () => {
  it('marks English and Spanish as launch-ready and keeps every locale available', () => {
    expect(LAUNCH_LANGUAGES.map((language) => language.code)).toEqual(['en', 'es']);
    expect(AVAILABLE_LANGUAGES.map((language) => language.code).sort()).toEqual(['de', 'en', 'es', 'pt']);
  });
});

describe('getInitialLanguage', () => {
  it('uses a saved launch language', () => {
    expect(getInitialLanguage('es', 'en-US')).toBe('es');
  });

  it('uses the browser language when nothing is saved', () => {
    expect(getInitialLanguage(null, 'es-MX')).toBe('es');
  });

  it.each(['de', 'pt'])('falls back to English for a saved %s choice', (code) => {
    expect(getInitialLanguage(code, 'en-US')).toBe('en');
  });

  it.each(['de-DE', 'pt-BR'])('falls back to English for a %s browser', (browserLanguage) => {
    expect(getInitialLanguage(null, browserLanguage)).toBe('en');
  });

  it('ignores a saved unsupported code and falls back to English', () => {
    expect(getInitialLanguage('fr', 'fr-FR')).toBe('en');
  });

  it('defaults to English when the browser language is unknown', () => {
    expect(getInitialLanguage(null, undefined)).toBe('en');
  });
});

describe('changeLanguage', () => {
  afterEach(async () => {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    await i18n.changeLanguage('en');
  });

  it('saves the choice so it survives a reload', async () => {
    await changeLanguage('es');

    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('es');
    expect(i18n.language).toBe('es');
    expect(getInitialLanguage(localStorage.getItem(LANGUAGE_STORAGE_KEY), 'en-US')).toBe('es');
  });
});

describe('<html lang> (DEBT-063)', () => {
  afterEach(async () => {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    await i18n.changeLanguage('en');
  });

  it('is set from the starting language', () => {
    expect(document.documentElement.lang).toBe(i18n.language);
  });

  it('follows every language change', async () => {
    await changeLanguage('es');
    expect(document.documentElement.lang).toBe('es');

    await changeLanguage('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('syncDocumentLanguage writes the given code', () => {
    syncDocumentLanguage('es');
    expect(document.documentElement.lang).toBe('es');
  });
});

// Android keeps the app open when the device or per-app language changes.
describe('a language change while the app is open', () => {
  const deviceSpeaks = (language: string) => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
    window.dispatchEvent(new Event('languagechange'));
  };

  afterEach(async () => {
    vi.restoreAllMocks();
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    await i18n.changeLanguage('en');
  });

  it('follows the device when no language was picked', async () => {
    deviceSpeaks('es-ES');
    await vi.waitFor(() => expect(i18n.language).toBe('es'));
  });

  it('keeps the language the user picked', async () => {
    await changeLanguage('en');
    deviceSpeaks('es-ES');
    await Promise.resolve();
    expect(i18n.language).toBe('en');
  });
});
