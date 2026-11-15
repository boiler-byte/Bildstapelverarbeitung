/** Offline-faehlige App-Shell, nur klassische Service-Worker-API. */
'use strict';

// Getrennte Caches je Installationspfad; nur unsere alten Cache-Versionen loeschen.
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'bildstapel-shell-' + new URL(SCOPE).pathname.replace(/[^a-zA-Z0-9]/g, '_') + '-';
const CACHE_NAME = CACHE_PREFIX + 'v5';
const ASSET_PATHS = [
  "./",
  "index.html",
  "manifest.json",
  "css/app.css",
  "jszip.min.js",
  "worker.js",
  "js/core/image.js",
  "js/core/state.js",
  "js/core/utils.js",
  "js/core/webp-animation.js",
  "js/core/webp-demux.js",
  "js/core/webp-mux.js",
  "js/core/worker-client.js",
  "js/editor/core.js",
  "js/editor/crop.js",
  "js/editor/grid.js",
  "js/editor/operations.js",
  "js/editor/preview.js",
  "js/main.js",
  "js/pwa.js",
  "js/ui/batch.js",
  "js/ui/export.js",
  "js/ui/gallery.js",
  "js/ui/history.js",
  "js/ui/import.js",
  "js/ui/shell.js",
  "js/ui/toolbar.js",
  "js/ui/webp-animated.js",
  "worker/operations.js",
  "worker/svg-trace.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png"
];

const urls = ASSET_PATHS.map(path => new URL(path, SCOPE).href);
const knownAssets = new Set(urls);
const fallbackPage = new URL('index.html', SCOPE).href;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urls.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(SCOPE)) return;

  if (request.mode === 'navigate') {
    // Online immer aktualisieren; offline die gespeicherte Startseite anzeigen.
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      const response = await cache.match(fallbackPage);
      return response || Response.error();
    }));
    return;
  }

  // Nur eigene statische Assets cachen, keine vom Nutzer importierten Bilder.
  url.search = '';
  url.hash = '';
  const key = url.href;
  if (!knownAssets.has(key)) return;
  event.respondWith(caches.open(CACHE_NAME).then(async cache => {
    const cached = await cache.match(key);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  }));
});
