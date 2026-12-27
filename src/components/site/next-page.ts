// The page a visitor is about to open is fetched while they point at its link, so it is there when they press
// (founder, 2026-12-26: "where preloading can be very helpful"). The browser does it by itself from these rules
// (Speculation Rules): on a computer when the pointer rests on a link, on a phone as the finger goes down. Only
// the page's HTML is fetched; none of its code runs, so nothing is counted as a visit and nothing moves. A browser
// that does not know the rules (Safari, Firefox) leaves them alone and opens pages as before.
//
// Only pages that are read and change nothing are named: never sign-in, the portals, the sign-up questions, a
// checkout, a seat or an invitation, where opening the address can itself do something (/portal forgets a kept
// invitation, for one).
import { ROUTES } from "./routes";

/** The addresses fetched ahead: each a reading page, and the pages under the country and state lists. */
export const READ_AHEAD: readonly string[] = [
  ROUTES.home,
  ROUTES.program,
  ROUTES.private,
  ROUTES.pricing,
  ROUTES.guarantee,
  ROUTES.faq,
  ROUTES.about,
  ROUTES.research,
  ROUTES.contact,
  ROUTES.schools,
  ROUTES.tutors,
  ROUTES.teach,
  ROUTES.freeTest,
  ROUTES.collegeScores,
  ROUTES.satPrep,
  `${ROUTES.satPrep}/*`,
  "/sat-scores/*",
  ROUTES.terms,
  ROUTES.privacy,
  ROUTES.refunds,
  ROUTES.cookies,
  ROUTES.credits,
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
