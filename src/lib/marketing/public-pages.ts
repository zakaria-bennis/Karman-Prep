import { ROUTES, SITE_PAGES } from "@/components/site/routes";

// The public marketing pages that sitemap.xml lists (docs/archive/design-rules.md, SEO requirements).
// Every path here is public in src/middleware.ts; portals, admin, auth and API routes stay out.

// Reserve is left out: a visitor with no account is sent to make one first, so a search engine only ever
// meets the sign-up page there, which robots.txt keeps it out of.
export const PUBLIC_SITEMAP_PATHS = SITE_PAGES.filter((path) => path !== ROUTES.reserve);

/** The site origin for absolute sitemap and robots URLs, without a trailing slash. */
export function siteOrigin(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "https://karmanprep.com").replace(/\/+$/, "");
}
