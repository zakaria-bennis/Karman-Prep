// The Page Studio shows the portals as sample people, by the same cookies as the admin's own View as. This marks the
// ones the studio set: they are for its frame, so the first page opened outside the studio ends them (middleware.ts).
// No server-only code here: the middleware reads it.
export const STUDIO_VIEW_COOKIE = "karman_view_as_studio";

/** Where the view is ended and written down (app/api/view-as/end), and then on to the page that was asked for. */
export const STUDIO_VIEW_END = "/api/view-as/end";

/** A page opened in a tab of its own, with a view the studio left on: the address that ends it first, or null. */
export function endsStudioView(request: {
  method: string;
  headers: Pick<Headers, "get">;
  cookies: { has(name: string): boolean };
  nextUrl: { pathname: string; search: string };
}): string | null {
  const { pathname, search } = request.nextUrl;
  if (request.method !== "GET" || !request.cookies.has(STUDIO_VIEW_COOKIE)) return null;
  // the studio's own frame asks as "iframe", and a page's own reads as "empty"
  if (request.headers.get("sec-fetch-dest") !== "document") return null;
  if (/^\/(studio|api)(\/|$)/.test(pathname)) return null;
  return `${STUDIO_VIEW_END}?to=${encodeURIComponent(pathname + search)}`;
}

/** Where to go on to: an address of this site and nothing else. Read as a browser reads it, which drops a tab or a line
 *  break and takes a backslash for a slash. */
export function ownPath(to: string): string {
  const here = "https://here.invalid";
  const url = to.startsWith("/") && URL.canParse(to, here) ? new URL(to, here) : null;
  const path = url?.origin === here ? url.pathname + url.search + url.hash : "/";
  return path.startsWith("//") ? "/" : path;
}
