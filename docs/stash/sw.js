// Keeps the app shell available offline. Saved data always comes from the network.
const CACHE = 'stash-v1';
const SHELL = [
  './', 'save.html', 'styles.css', 'save.css', 'config.js', 'common.js', 'app.js', 'save.js',
  'manifest.json', 'vendor/supabase.js', 'vendor/marked.js', 'vendor/purify.js', 'icons/icon192.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('stash-') && k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  // ignoreSearch: a share arrives as save.html?text=…, and must open offline too.
  event.respondWith(fetch(request).catch(() => caches.match(request, { ignoreSearch: true })));
});
