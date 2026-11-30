/**
 * ==============================================================================
 * JAGAKAS - SERVICE WORKER (PWA + OFFLINE FALLBACK + NETWORK-FIRST SUPABASE)
 * ==============================================================================
 */

const CACHE_NAME = 'jagakas-static-v1';
const OFFLINE_URL = '/index.html';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.json',
  '/logo-jagakas.png',
  '/icon-192.png',
  '/icon-512.png'
];

// 1. INSTALL: Simpan seluruh aset statis penting ke dalam Cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// 2. ACTIVATE: Bersihkan cache versi lama agar pembaruan langsung aktif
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

// 3. FETCH: Network-First untuk API Supabase, Cache-First untuk Aset Statis + Offline Fallback
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Lewati request non-GET (POST/PATCH/DELETE ke Supabase Auth/DB langsung ke jaringan)
  if (request.method !== 'GET') {
    return;
  }

  // A. Strategi NETWORK-FIRST untuk panggilan API Supabase agar data selalu sinkron
  if (
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('supabase.in') ||
    url.pathname.startsWith('/rest/') ||
    url.pathname.startsWith('/auth/')
  ) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          return networkResponse;
        })
        .catch(() => {
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) {
              return cachedResponse;
            }
            return new Response(
              JSON.stringify({ error: 'Offline: Tidak ada koneksi internet.' }),
              {
                status: 503,
                headers: { 'Content-Type': 'application/json' }
              }
            );
          });
        })
    );
    return;
  }

  // B. Offline Fallback untuk navigasi halaman (memenuhi syarat PWABuilder)
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match(request).then((cachedPage) => {
        if (cachedPage) {
          // Perbarui cache di latar belakang bila online
          fetch(request)
            .then((freshResponse) => {
              if (freshResponse && freshResponse.status === 200) {
                caches.open(CACHE_NAME).then((cache) => cache.put(request, freshResponse));
              }
            })
            .catch(() => {});
          return cachedPage;
        }
        return fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const copy = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return networkResponse;
          })
          .catch(() => caches.match(OFFLINE_URL));
      })
    );
    return;
  }

  // C. Strategi CACHE-FIRST untuk aset statis lokal & CDN
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            (url.origin === self.location.origin ||
              url.hostname.includes('fonts.googleapis.com') ||
              url.hostname.includes('fonts.gstatic.com') ||
              url.hostname.includes('cdn.jsdelivr.net'))
          ) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          if (request.destination === 'document') {
            return caches.match(OFFLINE_URL);
          }
        });
    })
  );
});
