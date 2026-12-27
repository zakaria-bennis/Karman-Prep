import { describe, expect, it } from "vitest";
import { LINK_PRELOAD_RULES, PRELOADED_PAGES } from "./link-preload";
import { ROUTES, SAT_PREP_PAGES, SITE_PAGES, STATE_PAGES } from "./routes";

/** True when `path` is one of the addresses asked for early. */
const preloaded = (path: string) =>
  PRELOADED_PAGES.some((page) =>
    page.endsWith("/*") ? path.startsWith(page.slice(0, -1)) : page === path
  );

describe("the next public page, asked for before the click", () => {
  it("covers every public page but Reserve", () => {
    for (const path of SITE_PAGES) expect(preloaded(path), path).toBe(path !== ROUTES.reserve);
    for (const path of [...SAT_PREP_PAGES, ...STATE_PAGES])
      expect(preloaded(path), path).toBe(true);
  });

  it("never asks early for a page that signs in, pays, or belongs to one person", () => {
    for (const path of [
      ROUTES.portal,
      ROUTES.signIn,
      ROUTES.signUp,
      ROUTES.start,
      ROUTES.reserve,
      ROUTES.billing,
      ROUTES.checkout,
      ROUTES.call,
      ROUTES.privateStart,
      "/dashboard/student",
      "/learn/daily",
      "/join/abc",
      "/admin",
      "/api/track",
    ])
      expect(preloaded(path), path).toBe(false);
  });

  it("is a prefetch rule only: the page is fetched, never run ahead of the click", () => {
    const rules = JSON.parse(LINK_PRELOAD_RULES);
    expect(Object.keys(rules)).toEqual(["prefetch"]);
    expect(rules.prefetch).toHaveLength(1);
    expect(rules.prefetch[0].eagerness).toBe("moderate");
    expect(rules.prefetch[0].where.and[0].href_matches).toEqual(PRELOADED_PAGES);
    // the shape that was seen to work in a browser: the pages, and the links left alone
    expect(rules.prefetch[0].where.and).toHaveLength(2);
    expect(Object.keys(rules.prefetch[0].where.and[1])).toEqual(["not"]);
  });
});
