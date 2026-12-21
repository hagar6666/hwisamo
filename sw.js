
const CACHE_NAME = "hwisamo-site-v3";
const SCOPE_URL = self.registration.scope;

const ASSETS = [
  "https://cdnjs.cloudflare.com/ajax/libs/chess.js/0.10.3/chess.min.js",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    try {
      const response = await fetch(SCOPE_URL);
      if (response.ok) await cache.put(SCOPE_URL, response.clone());
    } catch (e) {
      console.warn("페이지 캐시 실패:", e);
    }

    for (const url of ASSETS) {
      try {
        const response = await fetch(url);
        if (response.ok && response.type !== "opaque") {
          await cache.put(url, response);
        }
      } catch (e) {
        console.warn("라이브러리 캐시 실패:", url, e);
      }
    }

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key => key.startsWith("hwisamo-") && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (ASSETS.includes(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);

      if (cached) return cached;

      const response = await fetch(request);

      if (response.ok && response.type !== "opaque") {
        await cache.put(request, response.clone());
      }

      return response;
    })());
    return;
  }

  if (
    url.origin === self.location.origin &&
    request.mode === "navigate"
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);

      try {
        const response = await fetch(request);

        if (response.ok) {
          await cache.put(request, response.clone());
        }

        return response;
      } catch (e) {
        return (
          await cache.match(request) ||
          await cache.match(SCOPE_URL) ||
          Response.error()
        );
      }
    })());
  }
});
