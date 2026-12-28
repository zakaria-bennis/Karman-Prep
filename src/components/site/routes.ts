// Every address the marketing pages link to. Sitemap and middleware
// read the public list below, so a new page is added in one place.

export const ROUTES = {
  home: "/",
  program: "/program",
  private: "/private-tutoring",
  /** Pick a private package: book a free call, or buy it without one. */
  privateStart: "/private-tutoring/start",
  /** Reserve and pay for a cohort seat. */
  reserve: "/reserve",
  /** A signed-in visitor's own portal: /portal sends each kind of account (student, parent, tutor,
   *  school) to its own (src/app/portal/route.ts). */
  portal: "/portal",
  schools: "/schools",
  tutors: "/for-tutors",
  /** Teach at Karman: what it is, and the application with its video. */
  teach: "/teach",
  contact: "/contact",
  pricing: "/pricing",
  guarantee: "/guarantee",
  /** The free full-length test: one question answered on the page, then the account. */
  freeTest: "/free-practice-test",
  /** The average SAT score at each college, with the reader's own score among them. */
  collegeScores: "/sat-scores-for-colleges",
  /** SAT prep outside the United States: the list of countries. Each has a page under it (SAT_PREP_PAGES). */
  satPrep: "/sat-prep",
  faq: "/faq",
  about: "/about",
  research: "/research",
  terms: "/terms",
  privacy: "/privacy",
  refunds: "/refunds",
  cookies: "/cookies",
  credits: "/credits",
  signIn: "/auth/sign-in",
  signUp: "/auth/sign-up",
  /** The plan-finder: it asks student or parent first, so one button serves both. */
  start: "/onboarding",
  billing: "/billing",
  /** Book a free call, by itself. Optional: a private package is bought with no call. */
  call: "/call",
  /** A plan button: sign-up if needed, then straight to the payment page. */
  checkout: "/checkout/start",
} as const;

/** Who is behind Karman (company/AboutWho.tsx). */
export const FOUNDER_PAGE = `${ROUTES.about}#who`;

/** Built, but waiting for the founder's yes: on no list, and its address is not found outside development. To hold
 *  a state's page, name it here and have it answer notFound() (states.test.ts checks both). To hold a country, name
 *  every address it has: the country's routes answer notFound() for them by themselves (countries/index.ts, and
 *  countries.test.ts checks). Every page here waits since 2026-12-27: the founder has not seen any of them. */
export const HELD_PAGES: readonly string[] = [
  // its scene and page are being made again (founder, 2026-12-27)
  "/sat-scores/georgia",
  "/sat-scores/texas",
  "/sat-scores/tennessee",
  "/sat-scores/louisiana",
  "/sat-scores/kentucky",
  "/sat-scores/alabama",
  "/sat-prep/italy",
  "/sat-prep/italy/it",
  "/sat-prep/vietnam",
  "/sat-prep/vietnam/vi",
  "/sat-prep/united-kingdom",
  "/sat-prep/turkey",
  "/sat-prep/turkey/tr",
  "/sat-prep/china",
  "/sat-prep/china/zh",
  "/sat-prep/south-korea",
  "/sat-prep/south-korea/ko",
];
/** True wherever a held page must answer not found: everywhere but the developer's own server
 *  (`npm run dev:next`), where it opens so that it can be looked at before the yes. */
export const heldFromVisitors = (page: string) =>
  HELD_PAGES.includes(page) && process.env.NODE_ENV !== "development";
const notHeld = (page: string) => !HELD_PAGES.includes(page);

/** The country pages, and the version of each in its other language. Their words and facts are in
 *  lib/marketing/search/countries, whose test keeps this list the same as theirs. */
export const SAT_PREP_PAGES = (
  [
    "/sat-prep/india",
    "/sat-prep/india/hi",
    "/sat-prep/pakistan",
    "/sat-prep/pakistan/ur",
    "/sat-prep/bangladesh",
    "/sat-prep/bangladesh/bn",
    "/sat-prep/egypt",
    "/sat-prep/egypt/ar",
    "/sat-prep/morocco",
    "/sat-prep/morocco/fr",
    "/sat-prep/algeria",
    "/sat-prep/algeria/fr",
    "/sat-prep/tunisia",
    "/sat-prep/tunisia/fr",
    "/sat-prep/kenya",
    "/sat-prep/italy",
    "/sat-prep/italy/it",
    "/sat-prep/vietnam",
    "/sat-prep/vietnam/vi",
    "/sat-prep/united-kingdom",
    "/sat-prep/turkey",
    "/sat-prep/turkey/tr",
    "/sat-prep/china",
    "/sat-prep/china/zh",
    "/sat-prep/south-korea",
    "/sat-prep/south-korea/ko",
  ] as const
).filter(notHeld);

/** The admissions guides under them (lib/marketing/search/guides, whose test keeps this list the same). Italy,
 *  Vietnam, the United Kingdom, Turkey, China and South Korea have none. */
export const GUIDE_PAGES = [
  "/sat-prep/india/us-universities",
  "/sat-prep/india/hi/us-universities",
  "/sat-prep/pakistan/us-universities",
  "/sat-prep/pakistan/ur/us-universities",
  "/sat-prep/bangladesh/us-universities",
  "/sat-prep/bangladesh/bn/us-universities",
  "/sat-prep/egypt/us-universities",
  "/sat-prep/egypt/ar/us-universities",
  "/sat-prep/morocco/us-universities",
  "/sat-prep/morocco/fr/us-universities",
  "/sat-prep/algeria/us-universities",
  "/sat-prep/algeria/fr/us-universities",
  "/sat-prep/tunisia/us-universities",
  "/sat-prep/tunisia/fr/us-universities",
  "/sat-prep/kenya/us-universities",
] as const;

/** What an SAT score is worth in one state. Facts and words: lib/marketing/search/states. */
export const STATE_PAGES = (
  [
    "/sat-scores/florida",
    "/sat-scores/south-carolina",
    "/sat-scores/west-virginia",
    "/sat-scores/georgia",
    "/sat-scores/texas",
    "/sat-scores/tennessee",
    "/sat-scores/louisiana",
    "/sat-scores/kentucky",
    "/sat-scores/alabama",
  ] as const
).filter(notHeld);

/** Pages drawn with the marketing shell (its own header, theme switch and footer). */
export const SITE_PAGES = [
  ROUTES.home,
  ROUTES.program,
  ROUTES.private,
  ROUTES.reserve,
  ROUTES.schools,
  ROUTES.tutors,
  ROUTES.teach,
  ROUTES.contact,
  ROUTES.pricing,
  ROUTES.guarantee,
  ROUTES.freeTest,
  ROUTES.collegeScores,
  ROUTES.satPrep,
  ...SAT_PREP_PAGES,
  ...GUIDE_PAGES,
  ...STATE_PAGES,
  ROUTES.faq,
  ROUTES.about,
  ROUTES.research,
  ROUTES.terms,
  ROUTES.privacy,
  ROUTES.refunds,
  ROUTES.cookies,
  ROUTES.credits,
] as const;
