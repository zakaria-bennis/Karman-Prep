// The pages fetched ahead are reading pages only: a pointer resting on a link must never sign anyone in or out,
// open a portal, start a checkout or use up an invitation.
import { describe, expect, it } from "vitest";
import { NEXT_PAGE_RULES, READ_AHEAD } from "./next-page";
import { ROUTES, SITE_PAGES } from "./routes";

const NEVER = [
  ROUTES.signIn,
  ROUTES.signUp,
  ROUTES.portal,
  ROUTES.start,
  ROUTES.billing,
  ROUTES.call,
  ROUTES.checkout,
  ROUTES.reserve,
  ROUTES.privateStart,
];
/** As the browser matches an address pattern here: the whole path, with * for anything. */
const matches = (pattern: string, path: string) =>
  new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`).test(path);
const ahead = (path: string) => READ_AHEAD.some((pattern) => matches(pattern, path));

describe("the page fetched ahead", () => {
  it("is never one where opening the address does something", () => {
    for (const path of [
      ...NEVER,
      "/dashboard/student",
      "/learn/tests",
      "/tutor",
      "/school",
      "/admin",
      "/api/consent",
      "/join/abc",
      "/reserve/pay",
      "/checkout/pay",
      "/auth/sign-in",
      "/onboarding/questionnaire",
      "/private-tutoring/start",
      "/dev/as",
    ])
      expect(ahead(path), path).toBe(false);
  });

  it("is every other page of the site, so a new one is never forgotten", () => {
    for (const page of SITE_PAGES) expect(ahead(page), page).toBe(page !== ROUTES.reserve);
  });

  it("is each page a visitor reads, and the country and state pages", () => {
    for (const path of [
      "/",
      "/pricing",
      "/program",
      "/private-tutoring",
      "/faq",
      "/guarantee",
      "/sat-prep",
      "/sat-prep/india",
      "/sat-prep/morocco/fr",
      "/sat-scores/florida",
      "/sat-scores-for-colleges",
    ])
      expect(ahead(path), path).toBe(true);
  });

  it("only fetches the page, and only when a link is pointed at or pressed", () => {
    const rules = JSON.parse(NEXT_PAGE_RULES);
    expect(Object.keys(rules)).toEqual(["prefetch"]);
    expect(rules.prefetch).toHaveLength(1);
    expect(rules.prefetch[0].eagerness).toBe("moderate");
    expect(NEXT_PAGE_RULES).not.toContain("<");
    // one list and one exception: with a clause about "?" as well, Chromium fetched nothing at all
    const { and } = rules.prefetch[0].where;
    expect(and).toHaveLength(2);
    expect(and[0]).toEqual({ href_matches: READ_AHEAD });
    expect(Object.keys(and[1])).toEqual(["not"]);
  });
});
