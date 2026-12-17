/*
 * Next.js 16.3.8 names a built page's cache entry by its route, as in
 * `/route-cache/APP_PAGE/<sha256 of the route file>/$/about`. OpenNext for Cloudflare 1.19 still files
 * the pages it built by their plain path (`about.cache`), so asked for the new name it finds nothing and
 * every built page is drawn again on each visit. This turns the new name back into the plain path, the
 * same way OpenNext's own later releases do (`getPathFromRouteCacheKey`, @opennextjs/aws 4.2), which
 * need Next.js 16.4.5. Any other key (a fetch, an old-style key) comes back unchanged.
 * Used by open-next.config.ts; delete it once OpenNext is upgraded past 1.20.
 */

const ROUTE_CACHE_KEY_PREFIX =
  /^\/?route-cache\/(?:PAGES|APP_PAGE|APP_ROUTE)\/[0-9a-f]{64}\/\$(?=\/)/;

export function pageCacheKey(key: string): string {
  return key.replace(ROUTE_CACHE_KEY_PREFIX, "");
}
