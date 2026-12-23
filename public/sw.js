const CACHE_NAME = 'snap-weather-v5';
const STATIC_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon.svg?v=sun1',
  '/icons/icon-192.png?v=sun1',
  '/icons/icon-512.png?v=sun1',
  '/icons/apple-touch-icon.png?v=sun1',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  // Start the document request while the browser is waking up this worker.
  if (self.registration.navigationPreload) {
    event.waitUntil(self.registration.navigationPreload.enable().catch(() => {}));
  }
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never replay expired nowcasts or persist requests with personal credentials.
  if (url.pathname === '/api/weather' || request.headers.has('x-caiyun-token')) return;

  // API requests: Network-first with graceful cache fallback
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Navigation requests: Network-first, fallback to cached root
  if (request.mode === 'navigate') {
    const document = Promise.resolve(event.preloadResponse)
      .then((preloaded) => preloaded || fetch(request));
    // Clone before the browser starts reading. Never wait for the full SSR stream to paint.
    event.waitUntil(document.then((response) => {
      if (!response.ok) return;
      const copy = response.clone();
      return caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }).catch(() => {}));
    event.respondWith(document.catch(async () => (await caches.match(request)) || (await caches.match('/'))));
    return;
  }

  // Static assets: Stale-while-revalidate for fast offline load
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached && url.pathname.startsWith('/_next/static/')) return cached;
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
