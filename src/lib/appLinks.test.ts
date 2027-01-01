import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_LINK_HOST, appLinkPath } from './appLinks';

const read = (file: string) => readFileSync(resolve(process.cwd(), file), 'utf8');

describe('a web link handed to the app', () => {
    it('leads to the same screen', () => {
        expect(appLinkPath(`https://${APP_LINK_HOST}/circles/join/AB12?from=text`)).toBe('/circles/join/AB12?from=text');
    });

    it.each([
        'content://files/fitwizard-backup.json',
        `http://${APP_LINK_HOST}/plan`,
        `https://${APP_LINK_HOST}.evil.example/plan`,
        `https://${APP_LINK_HOST}//evil.example/plan`,
        'not a link',
    ])('is ignored when it is %s', (url) => {
        expect(appLinkPath(url)).toBeNull();
    });
});

describe('the files that let Android open links', () => {
    const filter = read('android/app/src/main/AndroidManifest.xml')
        .split('<intent-filter')
        .find((part) => part.startsWith(' android:autoVerify="true"'))!
        .split('</intent-filter>')[0];
    const claimed = Array.from(filter.matchAll(/android:path(?:Prefix)?="([^"]+)"/g), (match) => match[1]);

    it('name the same web address', () => {
        expect(filter).toContain('android:scheme="https"');
        expect(filter).toContain(`android:host="${APP_LINK_HOST}"`);
        expect(read('.github/workflows/ci.yml')).toContain(`VITE_PUBLIC_APP_ORIGIN: https://${APP_LINK_HOST}`);
    });

    // Sign-in emails come back to Home or to a page that needed an account.
    // The browser has to keep those, or the person ends up signed out in the app.
    it('leave Home and account pages to the browser', () => {
        expect(claimed).toContain('/plan');
        for (const path of ['/', '/clients', '/templates', '/revenue', '/circles/']) {
            expect(claimed).not.toContain(path);
        }
    });

    it('vouch for the certificate that signs the preview app', () => {
        const [statement] = JSON.parse(read('public/.well-known/assetlinks.json'));
        const signed = /certificate SHA-256 digest: ([0-9a-f]{64})/.exec(read('.github/workflows/ci.yml'))![1];

        expect(statement.relation).toEqual(['delegate_permission/common.handle_all_urls']);
        expect(statement.target.package_name).toBe('com.fitwizardly.app');
        expect(statement.target.sha256_cert_fingerprints).toContain(signed.toUpperCase().match(/../g)!.join(':'));
    });
});
