'use strict';

const CACHE_PREFIX = 'pesoledger-offline-';
const CACHE_NAME = `${CACHE_PREFIX}v2`;
const APP_SHELL = new URL('pesoledger-portfolio-debit-credit-tracker.html', self.registration.scope).href;
const OPTIONAL_FILES = [
  new URL('manifest.webmanifest', self.registration.scope).href,
  new URL('icon.svg', self.registration.scope).href
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        await cache.add(APP_SHELL);
        await Promise.all(OPTIONAL_FILES.map((file) => cache.add(file).catch(() => null)));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);
  if (request.method !== 'GET' || requestUrl.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(APP_SHELL, response.clone());
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return await cache.match(request, { ignoreSearch: true }) || await cache.match(APP_SHELL) ||
            new Response('PesoLedger is not cached yet. Connect to the internet once and reopen the app.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request)
      .then(async (savedFile) => savedFile || fetch(request).then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      }))
  );
});
