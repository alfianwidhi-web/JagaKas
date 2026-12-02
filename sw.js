/**
 * ==============================================================================
 * JAGAKAS - SERVICE WORKER (PWA + NETWORK-FIRST APP & SUPABASE + OFFLINE)
 * ==============================================================================
 */

const CACHE_NAME = 'jagakas-static-v4';
const OFFLINE_URL = '/';

const STATIC_ASSETS = [
  '/',
  '/style.css?v=4',
  '/app.js?v=4',
  '/manifest.json',
  '/logo-jagakas.png',
  '/icon-192.png',
  '/icon-512.png'
];

// 1. INSTALL: Simpan aset inti ke dalam Cache dan langsung aktifkan versi baru
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// 2. ACTIVATE: Hapus seluruh cache versi lama agar pembaruan langsung terlihat di HP
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// 3. FETCH: Network-First untuk Supabase & File Aplikasi Lokal, Cache-First untuk Ikon/CDN
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') {
    return;
  }

  // A. Network-First untuk API Supabase
  if (
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('supabase.in') ||
    url.pathname.startsWith('/rest/') ||
    url.pathname.startsWith('/auth/')
  ) {
    event.respondWith(
      fetch(request)
        .catch(() => {
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) return cachedResponse;
            return new Response(
              JSON.stringify({ error: 'Offline: Tidak ada koneksi internet.' }),
              { status: 503, headers: { 'Content-Type': 'application/json' } }
            );
          });
        })
    );
    return;
  }

  // B. Network-First untuk navigasi HTML & file aplikasi lokal (style.css, app.js, manifest)
  if (
    request.mode === 'navigate' ||
    (url.origin === self.location.origin &&
      (url.pathname === '/' ||
        url.pathname.endsWith('.html') ||
        url.pathname.endsWith('.css') ||
        url.pathname.endsWith('.js') ||
        url.pathname.endsWith('manifest.json')))
  ) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(request).then((cached) => {
            if (cached) return cached;
            if (request.mode === 'navigate') return caches.match(OFFLINE_URL);
          });
        })
    );
    return;
  }

  // C. Cache-First untuk gambar/ikon lokal & CDN eksternal
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(request).then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          (url.origin === self.location.origin ||
            url.hostname.includes('fonts.googleapis.com') ||
            url.hostname.includes('fonts.gstatic.com') ||
            url.hostname.includes('cdn.jsdelivr.net'))
        ) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
        }
        return networkResponse;
      });
    })
  );
});
