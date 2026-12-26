/*
 * The Cloudflare Worker's shared cache (caches.default), for a value that is slow to find and the same
 * for every student, such as the day's challenge question or the Library skill counts. Every server in the
 * same place reads it, so a fresh server does not have to find the value again. Outside a Worker
 * (tests, scripts, `next dev`) there is none: reads find nothing and writes do nothing. A copy can hold
 * what no visitor may see (the day's challenge pick carries its answer key), so its address answers 404
 * to every visitor (SHARED_CACHE_PATH below). It reads no setting but the site's address and the build
 * stamp; import it on the server only.
 */

function sharedCache(): Cache | null {
  const store = (globalThis as { caches?: { default?: Cache } }).caches;
  return store?.default ?? null;
}

/** Where the copies live on the site's own host. A visitor asking for it is answered 404 before
 *  anything else runs, by the Worker (scripts/build/patch-cf-worker.mjs) and by the middleware, since a
 *  copy may hold an answer key. */
export const SHARED_CACHE_PATH = "/__kp-cache";

export const isSharedCachePath = (pathname: string) =>
  pathname === SHARED_CACHE_PATH || pathname.startsWith(`${SHARED_CACHE_PATH}/`);

/** The copy's address: a made-up path on the site's own host, which the cache needs, with this build's
 *  stamp in it (next.config.mjs), so a new deploy never reads a copy the last one wrote. */
export function sharedKey(name: string): string {
  const origin = process.env.NEXT_PUBLIC_APP_URL || "https://karmanprep.com";
  const build = process.env.KP_BUILD_ID || "dev";
  return `${origin.replace(/\/+$/, "")}${SHARED_CACHE_PATH}/${encodeURIComponent(build)}/${encodeURIComponent(name)}`;
}

/** The kept copy, or null when there is none (or it could not be read). */
export async function readShared<T>(name: string): Promise<T | null> {
  const cache = sharedCache();
  if (!cache) return null;
  try {
    const hit = await cache.match(sharedKey(name));
    return hit ? ((await hit.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Keeps a copy for at most `seconds`. A failure is quiet: the caller still has its value. */
export async function writeShared(name: string, value: unknown, seconds: number): Promise<void> {
  const cache = sharedCache();
  if (!cache) return;
  try {
    await cache.put(
      sharedKey(name),
      new Response(JSON.stringify(value), {
        headers: {
          "content-type": "application/json",
          "cache-control": `public, max-age=${Math.max(1, Math.round(seconds))}`,
        },
      })
    );
  } catch {
    // the copy in memory still serves this server
  }
}
