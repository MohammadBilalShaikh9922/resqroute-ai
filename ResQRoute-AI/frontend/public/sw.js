
const CACHE_NAME = "resqroute-static-v2";

const APP_ASSETS = [
  "/icon-192.png",
  "/icon-512.png",
];

// Install the updated service worker.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_ASSETS);
    })
  );

  self.skipWaiting();
});

// Remove old ResQRoute caches and activate the new worker.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then(async (cacheNames) => {
      await Promise.all(
        cacheNames
          .filter(
            (name) =>
              name.startsWith("resqroute-static-") &&
              name !== CACHE_NAME
          )
          .map((name) => caches.delete(name))
      );

      await self.clients.claim();
    })
  );
});

// Prefer the latest network files.
// Use cached files only when the network is unavailable.
self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  const isNextStatic = url.pathname.startsWith("/_next/static/");
  const isAppIcon = url.pathname.startsWith("/icon-");

  if (!isNextStatic && !isAppIcon) return;

  event.respondWith(
    (async () => {
      try {
        const networkResponse = await fetch(request);

        if (networkResponse.ok) {
          const cache = await caches.open(CACHE_NAME);

          await cache.put(request, networkResponse.clone());
        }

        return networkResponse;
      } catch (error) {
        const cachedResponse = await caches.match(request);

        if (cachedResponse) {
          return cachedResponse;
        }

        return new Response("Resource unavailable offline.", {
          status: 503,
          statusText: "Service Unavailable",
        });
      }
    })()
  );
});
