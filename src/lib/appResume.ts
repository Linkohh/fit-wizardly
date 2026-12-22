/**
 * Calls `callback` each time the native app returns to the foreground.
 * Returns a function that stops listening. A no-op where the plugin is missing.
 */
export function onAppResume(callback: () => void): () => void {
  let stopped = false;
  let remove: (() => void) | null = null;
  void import('@capacitor/app')
    .then(({ App }) =>
      App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) callback();
      }),
    )
    .then((handle) => {
      if (stopped) void handle.remove();
      else remove = () => void handle.remove();
    })
    .catch(() => undefined);
  return () => {
    stopped = true;
    remove?.();
  };
}
