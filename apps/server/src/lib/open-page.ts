/**
 * Opens a page with a full load. Signing in and out, and setting up a kitchen screen, use it: custom code (Settings > Custom code) starts and stops only
 * when the browser loads a page in full, and it must start after sign-in and stop before someone types a password.
 */
export function openWithFullLoad(path: string) {
  window.location.assign(path);
}
