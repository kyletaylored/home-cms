// Minimal service worker for PWA installability.
//
// Security invariant: NEVER cache API responses, auth routes, or HTML pages
// containing household data. All requests go straight to the network.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API calls, auth pages, or document navigations.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname === "/login" ||
    url.pathname === "/setup" ||
    request.mode === "navigate"
  ) {
    return;
  }

  // Strict network-only pass-through for same-origin static assets.
  event.respondWith(fetch(request));
});
