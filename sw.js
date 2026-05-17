// Service Worker - מתמטיקה 806
// Version: bump this number when releasing a new version
const CACHE_VERSION = 'math806-v1';

// Core files - always cached on install
const CORE_ASSETS = [
  './',
  './trig_study.html',
  './manifest.json'
];

// CDN assets - cached on first use
const CDN_HOSTS = [
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

// ===== INSTALL =====
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => {
        console.log('[SW] Caching core assets');
        return cache.addAll(CORE_ASSETS);
      })
      .then(() => self.skipWaiting())
      .catch(err => console.error('[SW] Install error:', err))
  );
});

// ===== ACTIVATE - clean old caches =====
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_VERSION)
            .map(k => {
              console.log('[SW] Deleting old cache:', k);
              return caches.delete(k);
            })
      ))
      .then(() => self.clients.claim())
  );
});

// ===== FETCH - hybrid strategy =====
self.addEventListener('fetch', event => {
  const { request } = event;

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // CDN assets (JSXGraph etc.) - cache-first, fall back to network
  if (CDN_HOSTS.some(host => url.hostname.includes(host))) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached;
        return fetch(request).then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_VERSION).then(c => c.put(request, clone));
          }
          return response;
        }).catch(() => {
          // CDN unavailable - degrade gracefully
          console.warn('[SW] CDN unavailable:', url.href);
          return new Response('', { status: 503, statusText: 'CDN offline' });
        });
      })
    );
    return;
  }

  // Navigation requests (HTML) - network-first, cache fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_VERSION).then(c => c.put(request, clone));
          }
          return response;
        })
        .catch(() => {
          return caches.match(request)
            .then(cached => cached || caches.match('./trig_study.html'));
        })
    );
    return;
  }

  // Same-origin static assets - cache-first
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached;
        return fetch(request).then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_VERSION).then(c => c.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // Everything else - network with cache fallback
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});

// ===== MESSAGE - allow manual update trigger from app =====
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
