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
const CACHE = "kp-offline-6d6832a7";
// Cloudflare serves public/offline.html at /offline and answers /offline.html with a redirect; a
// redirected response can't answer a page load, so the worker keeps the page under /offline.
const OFFLINE_URL = "/offline";
// the pause before the one retry of a page load that never reached a server
const RETRY_AFTER_MS = 800;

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
      // the page asked for early, while this worker woke: if that failed, the page is asked for itself
      try {
        const early = await event.preloadResponse;
        if (early) return early;
      } catch {
        /* a failed preload says nothing about the network: the plain request below decides */
      }
      try {
        return await fetch(event.request);
      } catch (error) {
        // only a request that never reached a server lands here: a server's own error page is passed on.
        // While the device still says it is online, one more try a moment later (a dropped connection, a
        // reset during a deploy), so a single failure never shows the offline page to someone online.
        // Only a plain GET is asked again: a sent form (POST) is never sent twice.
        if (event.request.method === "GET" && self.navigator.onLine !== false) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
          try {
            return await fetch(event.request);
          } catch {
            /* still nothing: the offline page */
          }
        }
        const kept = await caches.match(OFFLINE_URL);
        if (kept) return kept;
        throw error;
      }
    })()
  );
});
