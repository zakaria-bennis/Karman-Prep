// The next public page is fetched before the click (speed pass, 2026-12-27).
//
// Links between the marketing pages are plain <a>, each a full load (SitePage.tsx). In Chrome, Edge and the
// other Chromium browsers this asks for the page a visitor is about to open as soon as they point at its
// link or press down on it, so the page is already in hand when the click lands. Nothing on the screen
// changes: the same page loads the same way, only its first wait is gone. Browsers that do not know
// speculation rules (Safari, Firefox) ignore the tag.
//
// Only the public pages: each answers the same to everyone and does nothing when it is asked for. The
// portals, sign-in, sign-up, the guided sign-up questions, Reserve, the payment pages and anything with an
// address of its own (an invitation, a seat) are left out, so asking early never signs anyone in or out,
// spends anything or uses up a link. A fetch that is never used costs one small page (about 25 KB).
import { ROUTES, SITE_PAGES } from "./routes";

/** Under these every page is public and of the same kind (the country pages, their guides, the states). */
const FAMILIES = ["/sat-prep/*", "/sat-scores/*"] as const;

/** The addresses asked for early: the single public pages by name, and the families above. */
export const PRELOADED_PAGES: readonly string[] = [
  ...SITE_PAGES.filter(
    (path) =>
      path !== ROUTES.reserve && !FAMILIES.some((family) => path.startsWith(family.slice(0, -1)))
  ),
  ...FAMILIES,
];

/** The rules as the browser reads them (a <script type="speculationrules">). "moderate": on a computer,
 *  after the pointer has rested on the link for a moment or the button goes down; on a phone, as the
 *  finger goes down. A link that opens elsewhere or downloads is left alone.
 *
 *  Checked in Chromium on the live site (2026-12-27): with these rules a click from one public page to
 *  another is answered from the early fetch: the next page first paints in about 0.11 s, from 0.28 s
 *  (median of 12 clicks each way; its first byte in about 20 ms, from 120 to 230 ms).
 *  A further clause that left out links with a question mark ("/*\\?*") stopped every early fetch, so
 *  it is gone; the public pages answer the same with or without one. */
export const LINK_PRELOAD_RULES = JSON.stringify({
  prefetch: [
    {
      where: {
        and: [
          { href_matches: PRELOADED_PAGES },
          { not: { selector_matches: "[target=_blank], [download], [rel~=nofollow]" } },
        ],
      },
      eagerness: "moderate",
    },
  ],
});
