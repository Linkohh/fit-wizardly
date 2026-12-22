import { describe, expect, it } from 'vitest';
import { describeSyncError } from '../syncErrorReason';

describe('describeSyncError', () => {
  it.each([
    ['HTTP 500', { key: 'http', code: 500 }],
    ['HTTP 429', { key: 'http', code: 429 }],
    ['Failed to load exercise snapshot: HTTP 404', { key: 'http', code: 404 }],
    ['signal is aborted without reason', { key: 'timeout' }],
    ['The operation was aborted.', { key: 'timeout' }],
    ['The operation timed out.', { key: 'timeout' }],
    ['Failed to fetch', { key: 'network' }],
    ['Load failed', { key: 'network' }],
    ['NetworkError when attempting to fetch resource.', { key: 'network' }],
    ['wger pagination completed with fewer records than expected', { key: 'incomplete' }],
    ['wger pagination did not complete before the page limit', { key: 'incomplete' }],
    ['Live exercise catalog did not pass validation', { key: 'invalid' }],
    ['Unexpected wger response shape', { key: 'invalid' }],
    ['Rejected wger pagination URL from untrusted origin: https://evil.example', { key: 'invalid' }],
    ['something nobody planned for', { key: 'unknown' }],
  ])('%s', (message, expected) => {
    expect(describeSyncError(message)).toEqual(expected);
  });

  it('returns nothing when there was no error', () => {
    expect(describeSyncError(null)).toBeNull();
    expect(describeSyncError(undefined)).toBeNull();
    expect(describeSyncError('')).toBeNull();
  });

  it('prefers the status code over a keyword elsewhere in the text', () => {
    expect(describeSyncError('HTTP 504 gateway timeout')).toEqual({ key: 'http', code: 504 });
  });
});
