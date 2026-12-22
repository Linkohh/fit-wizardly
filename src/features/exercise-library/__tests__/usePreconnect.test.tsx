import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { usePreconnect } from '../usePreconnect';

const links = (origin: string) => document.head.querySelectorAll(`link[rel="preconnect"][href="${origin}"]`);

describe('usePreconnect', () => {
  afterEach(() => {
    document.head.querySelectorAll('link[rel="preconnect"]').forEach((link) => link.remove());
  });

  it('adds a preconnect hint while mounted and removes it on unmount', () => {
    const { unmount } = renderHook(() => usePreconnect('https://images.example'));
    expect(links('https://images.example')).toHaveLength(1);

    unmount();
    expect(links('https://images.example')).toHaveLength(0);
  });

  it('does nothing without an origin', () => {
    renderHook(() => usePreconnect(null));

    expect(document.head.querySelectorAll('link[rel="preconnect"]')).toHaveLength(0);
  });

  it('follows the origin when it changes', () => {
    const { rerender } = renderHook(({ origin }) => usePreconnect(origin), {
      initialProps: { origin: 'https://one.example' as string | null },
    });
    rerender({ origin: 'https://two.example' });

    expect(links('https://one.example')).toHaveLength(0);
    expect(links('https://two.example')).toHaveLength(1);
  });

  it('does not duplicate, or remove, a hint that someone else added', () => {
    const existing = document.createElement('link');
    existing.rel = 'preconnect';
    existing.href = 'https://shared.example';
    document.head.appendChild(existing);

    const { unmount } = renderHook(() => usePreconnect('https://shared.example'));
    expect(links('https://shared.example')).toHaveLength(1);

    unmount();
    expect(links('https://shared.example')).toHaveLength(1);
  });
});
