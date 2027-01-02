"use strict";

const CACHE_NAME = "jarvis-static-v40";
const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/jarvis.css",
  "./js/jarvis.js",
  "./js/ai-engine.js",
  "./js/live2d-avatar.mjs",
  "./js/studio.js",
  "./js/knowledge-brain.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Never cache live API responses such as weather, news or search.
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy));
        }
        return response;
      }).catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Always prefer fresh JavaScript and CSS so fixes are not hidden by an old cache.
  const isAppCode = /\.(js|css)$/.test(url.pathname);
  if (isAppCode) {
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request).then(cached => cached || new Response("Offline", {
        status: 503,
        headers: { "Content-Type": "text/plain" }
      })))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      const network = fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      });
      return cached || network.catch(() => new Response("Offline", {
        status: 503,
        headers: { "Content-Type": "text/plain" }
      }));
    })
  );
});
