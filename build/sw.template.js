/*
 * Keeps a copy of this site's own files so Tenths opens without a connection. It never sees your
 * work, which lives in the browser's database and not in these files, and it never contacts
 * another site.
 */
const PREFIX = 'tenths-site-';
/** Names used by earlier versions. Their copies are cleared away too. */
const EARLIER = ['owed-site-'];
const CACHE = `${PREFIX}__VERSION__`;
const FILES = ['__FILES__'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});

// A new version waits until every open tab of the old one is closed, so no page loses its files mid-use.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((name) => [PREFIX, ...EARLIER].some((p) => name.startsWith(p)) && name !== CACHE).map((name) => caches.delete(name)))),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // Every visitor gets the same files, so a server's Vary header must not hide a stored one.
  const stored = () => caches.open(CACHE).then((cache) => cache.match(request.url, { ignoreSearch: true, ignoreVary: true }));
  if (request.mode === 'navigate') {
    // Pages: the latest one when online, the stored one when not.
    event.respondWith(fetch(request).catch(async () => (await stored()) ?? Response.error()));
    return;
  }
  // Scripts, styles and fonts carry a fingerprint in their name, so a stored copy is always right.
  event.respondWith(stored().then((found) => found ?? fetch(request)));
});
