// Karman's service worker. It does one thing: when a PAGE is asked for and the network is gone, it
// answers with Karman's own offline page (public/offline.html) instead of the browser's.
//
// What it never does: it keeps no copy of any page, script, style or answer of the app, so it can
// never show a stale page or stand in the way of a deploy. Every request still goes to the network
// first, and anything that is not a page load is not touched at all.
//
// To retire it: ship this file with only the two lines
//   self.addEventListener("install", () => self.skipWaiting());
//   self.addEventListener("activate", () => self.registration.unregister());
// The name ends with the first eight characters of offline.html's SHA-256, so a changed page makes a
// new worker, which fetches the new copy (src/components/shared/offline-page.test.ts fails until the two agree).
const CACHE = "kp-offline-d4cdcb55";
// Cloudflare serves public/offline.html at /offline and answers /offline.html with a redirect; a
// redirected response can't answer a page load, so the worker keeps the page under /offline.
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("kp-offline-") && name !== CACHE)
          .map((name) => caches.delete(name))
      );
      // the page request starts while this worker wakes, so a page load never waits for it
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    (async () => {
      try {
        const early = await event.preloadResponse;
        if (early) return early;
        return await fetch(event.request);
      } catch (error) {
        // only a request that never reached a server lands here: a server's own error page is passed on
        const kept = await caches.match(OFFLINE_URL);
        if (kept) return kept;
        throw error;
      }
    })()
  );
});
