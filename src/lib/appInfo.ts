/** Semantic version of the app, sourced from package.json at build time. */
export const APP_VERSION: string = __APP_VERSION__;

/** The installed build includes its preview suffix. Release notes group builds by APP_VERSION. */
export function getDisplayVersion(): string {
  const build: unknown = import.meta.env.VITE_ANDROID_PREVIEW_BUILD;
  return typeof build === 'string' && build ? `${APP_VERSION}-preview.${build}` : APP_VERSION;
}
