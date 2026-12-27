let cachedSupport: boolean | null = null;

export function isWebGLSupported(): boolean {
  if (cachedSupport !== null) {
    return cachedSupport;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  if (!('WebGLRenderingContext' in window)) {
    cachedSupport = false;
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const context =
      canvas.getContext('webgl2') ??
      canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl');
    cachedSupport = Boolean(context);
  } catch {
    cachedSupport = false;
  }

  return cachedSupport;
}

export function resetWebGLSupportCacheForTests(override: boolean | null = null): void {
  cachedSupport = override;
}
