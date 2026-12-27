// The page a visitor is about to open is fetched while they point at its link, so it is there when they press
// (founder, 2026-12-26: "where preloading can be very helpful"). The browser does it by itself from these rules
// (Speculation Rules): on a computer when the pointer rests on a link, on a phone as the finger goes down. Only
// the page's HTML is fetched; none of its code runs, so nothing is counted as a visit and nothing moves. A browser
// that does not know the rules (Safari, Firefox) leaves them alone and opens pages as before.
//
// Only pages that are read and change nothing are named: never sign-in, the portals, the sign-up questions, a
// checkout, a seat or an invitation, where opening the address can itself do something (/portal forgets a kept
// invitation, for one).
import { ROUTES, SITE_PAGES } from "./routes";

/** The country, guide and state pages: many, so each list is named by its folder. */
const FAMILIES = [`${ROUTES.satPrep}/`, "/sat-scores/"];

/** The addresses fetched ahead: every page of the site (routes.ts, so a new one is never forgotten) but
 *  the seat reservation, which holds a seat and leads to a payment. */
export const READ_AHEAD: readonly string[] = [
  ...SITE_PAGES.filter(
    (page) => page !== ROUTES.reserve && !FAMILIES.some((family) => page.startsWith(family))
  ),
  ...FAMILIES.map((family) => `${family}*`),
];

/** The rules as the browser reads them (a script of type "speculationrules", SitePage.tsx). */
export const NEXT_PAGE_RULES = JSON.stringify({
  prefetch: [
    {
      where: {
        and: [
          { href_matches: READ_AHEAD },
          // a link that opens elsewhere or saves a file is not the next page
          { not: { selector_matches: "[target=_blank], [download]" } },
        ],
      },
      eagerness: "moderate",
    },
  ],
});
