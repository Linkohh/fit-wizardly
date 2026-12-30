/**
 * iOS web views do not report Reduce Transparency to CSS, so the app asks the
 * system and marks <html>. Everywhere else the media query in index.css does it.
 */
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { getNativePlatform } from '@/lib/platform';

/** Native side: GlassAccessibilityPlugin in ios/App/App/SceneDelegate.swift. */
interface GlassAccessibilityPlugin {
  getReduceTransparency(): Promise<{ value: boolean }>;
  addListener(event: 'change', listener: (state: { value: boolean }) => void): Promise<PluginListenerHandle>;
}

const GlassAccessibility = registerPlugin<GlassAccessibilityPlugin>('GlassAccessibility');

function mark({ value }: { value: boolean }) {
  document.documentElement.classList.toggle('reduce-transparency', value);
}

export async function followReduceTransparency(): Promise<void> {
  if (getNativePlatform() !== 'ios') return;

  try {
    await GlassAccessibility.addListener('change', mark);
    mark(await GlassAccessibility.getReduceTransparency());
  } catch (error) {
    console.warn('Reduce Transparency could not be read', error);
  }
}
