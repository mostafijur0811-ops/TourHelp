/**
 * service-worker.js
 * -----------------------------------------------------------------------
 * 🏆 SRS Official Tournament Manager
 * Provides offline support / PWA installability by caching the app shell
 * (HTML, CSS, JS, fonts). Firebase/Firestore requests are always sent to
 * the network (never cached) so tournament data stays live and accurate;
 * Firestore's own offline persistence (enabled in firebase.js) handles
 * offline reads for that data separately.
 * -----------------------------------------------------------------------
 */

const CACHE_NAME = "srs-tournament-manager-v3";

// App-shell files to pre-cache on install
const APP_SHELL = [
  "./",
  "./index.html",
  "./tournament.html",
  "./register.html",
  "./success.html",
  "./login.html",
  "./admin.html",
  "./css/style.css",
  "./css/admin.css",
  "./css/responsive.css",
  "./js/config.js",
  "./js/firebase.js",
  "./js/utils.js",
  "./js/app.js",
  "./js/admin.js",
  "./manifest.json"
];

/* --------------------------------- INSTALL --------------------------------- */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch((err) => {
      console.warn("Service worker: pre-cache failed for some assets", err);
    })
  );
  self.skipWaiting();
});

/* -------------------------------- ACTIVATE ---------------------------------- */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

/* ---------------------------------- FETCH ------------------------------------ */
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Never intercept Firebase/Firestore/Storage/Auth calls — always go to network
  // so tournament data, registrations, and auth state stay live.
  const isFirebaseCall =
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("firebaseapp.com") ||
    url.hostname.includes("firebasestorage.app");

  if (isFirebaseCall || event.request.method !== "GET") {
    return; // let the browser handle it normally
  }

  // Cache-first for the app shell, falling back to network, then to the
  // cached index.html for navigation requests (SPA-style offline fallback).
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          // Cache successful same-origin responses for next time
          if (response.ok && url.origin === self.location.origin) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => {
          if (event.request.mode === "navigate") {
            return caches.match("./index.html");
          }
        });
    })
  );
});
