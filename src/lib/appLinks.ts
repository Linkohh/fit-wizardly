/**
 * Web links that open the app. Android only sends the ones claimed in
 * AndroidManifest.xml, once public/.well-known/assetlinks.json is deployed.
 */
export const APP_LINK_HOST = 'fitswizardbeta.vercel.app';

/** The screen a web link points to, or null if it isn't one of ours. */
export function appLinkPath(url: string): string | null {
    try {
        const { protocol, host, pathname, search, hash } = new URL(url);
        // A second leading slash would be read as another website.
        if (protocol !== 'https:' || host !== APP_LINK_HOST || pathname.startsWith('//')) return null;
        return `${pathname}${search}${hash}`;
    } catch {
        return null;
    }
}
