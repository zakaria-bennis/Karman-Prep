// The pages that load nothing of Clerk for a visitor who is not signed in: the marketing pages. The same list the
// launched site's middleware skips Clerk for (middleware.ts, CLERK_SKIP_PATHS), less the few that are not drawn
// with the site's frame. Every other address keeps Clerk around the whole page, as before: when in doubt, Clerk.
import { ROUTES, SITE_PAGES } from "@/components/site/routes";

/** Reserve a seat reads the signed-in account (middleware.ts, PAGES_WITH_ACCOUNT) and takes a payment. */
const WITH_CLERK: readonly string[] = [ROUTES.reserve];

const OPEN = new Set<string>(SITE_PAGES.filter((page) => !WITH_CLERK.includes(page)));

export function isOpenPage(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return OPEN.has(path);
}

/** Clerk's own note of a session in this browser: the cookie it keeps beside the session, 0 or absent when nobody
 *  is signed in. The public header's first paint reads the same cookie (SitePage.tsx, SIGNED_IN_BOOT). */
export const SESSION_COOKIE = /(?:^|; )__client_uat[^=]*=[1-9]/;
