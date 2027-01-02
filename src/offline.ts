/** Lets Tenths open without a connection after the first visit. The worker stores this site's own files only. */
export function registerOffline(path: string) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(path).catch(() => {
      // Private windows and some settings refuse it. The site works the same with a connection.
    });
  });
}
