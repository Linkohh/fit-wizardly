/** The browser and catalog proxy must agree on which pages a full sync can request. */
export const WGER_PAGE_SIZE = 100;
export const WGER_MAX_PAGES = 30;
const CATALOG_PATH = '/api/v2/exerciseinfo/';
export const WGER_API_URL = `https://wger.de${CATALOG_PATH}`;
const ALLOWED_ORIGINS = new Set(['https://wger.de', 'https://www.wger.de']);

export function isWgerCatalogUrl(url: URL): boolean {
  return (
    ALLOWED_ORIGINS.has(url.origin) &&
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    !url.hash &&
    url.pathname === CATALOG_PATH
  );
}
