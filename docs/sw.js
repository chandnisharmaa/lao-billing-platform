/*
 * Keeps a copy of this site's own files so Owed opens without a connection. It never sees your
 * work, which lives in the browser's database and not in these files, and it never contacts
 * another site.
 */
const PREFIX = 'owed-site-';
const CACHE = `${PREFIX}786a34b9d073`;
const FILES = [
  "accessibility/",
  "assets/instrument-sans-latin-wght-normal-C3if3YWj.woff2",
  "assets/marketing-B6UDpE6w.js",
  "assets/marketing-Bg5cueKi.css",
  "assets/pdf-Dtn7RWci.js",
  "assets/pdf-m22wU6Pp.js",
  "assets/pdf.worker.min-B5Yc7dP4.js",
  "assets/pdf.worker.min-ChrdkRVO.js",
  "assets/policy-KteIu4Tc.css",
  "assets/rates-CRZccl3x.css",
  "assets/rates-DsZgXhbo.js",
  "assets/source-serif-4-latin-wght-normal-BbGkfEy-.woff2",
  "assets/workspace-BA3Ofe7g.js",
  "assets/workspace-rhTLl9Q0.css",
  "favicon.svg",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "./",
  "licences.txt",
  "manifest.webmanifest",
  "privacy/",
  "shots/phone-home.webp",
  "shots/phone-log.webp",
  "terms/",
  "workspace/"
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});

// A new version waits until every open tab of the old one is closed, so no page loses its files mid-use.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)))),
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
