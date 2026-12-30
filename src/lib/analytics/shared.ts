// Pure analytics helpers: limits, path clean-up, which surface a page belongs to. In the browser too.

/** The public site's own rows are kept this long, then deleted (server.ts). The daily totals stay. */
export const ANALYTICS_RETENTION_MONTHS = 13;

/** One POST carries at most this many events and this many bytes. */
export const MAX_BATCH = 25;
export const MAX_BODY_BYTES = 16 * 1024;
/** At most this many events a minute reach the database from one signed-in person, and from one address
 *  signed out (a whole classroom may share one). The visit's id is the browser's own word, so nothing is
 *  counted by it. */
export const EVENTS_PER_MINUTE = { person: 120, address: 1200 } as const;

const ID_SEGMENT =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|user_[A-Za-z0-9]+|dev_seed_[a-z_]+|\d+|[A-Za-z0-9_-]{20,})$/;

/** The path only: no query or hash, ids replaced by ":id", at most 200 characters. */
export function normalizePath(raw: string): string {
  const path = raw.split(/[?#]/)[0] || "/";
  // a Page Studio invite carries its secret in the path: never kept, whatever its length
  if (/^\/studio\/join(\/|$)/i.test(path)) return "/studio/join/:id";
  const parts = path
    .split("/")
    .filter(Boolean)
    .slice(0, 8)
    .map((p) => {
      let seg = p;
      try {
        seg = decodeURIComponent(p);
      } catch {
        // keep as sent
      }
      if (ID_SEGMENT.test(seg) || seg.includes("@")) return ":id";
      return seg.replace(/[^A-Za-z0-9_.:\-[\]]/g, "").slice(0, 40) || ":id";
    });
  return ("/" + parts.join("/")).slice(0, 200);
}

/** Signed-in pages. Every other address is the public site, an address that does not exist included, so a
 *  new public page is counted from its first day. */
const PORTALS = ["/dashboard", "/learn", "/tutor", "/school", "/billing"];
/** Karman's own screens: never counted. */
const OURS = ["/admin", "/studio", "/dev"];

export const under = (path: string, list: readonly string[]) =>
  list.some((p) => path === p || path.startsWith(p + "/"));

export function surfaceOf(path: string): "site" | "portal" | "ours" {
  return under(path, OURS) ? "ours" : under(path, PORTALS) ? "portal" : "site";
}
