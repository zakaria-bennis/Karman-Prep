// The marketing pages load nothing of Clerk for a visitor who is not signed in (components/auth/ClerkWhere.tsx).
// A page that is wrongly on that list would break for everyone: a part of it that asks Clerk would find none. So the
// list is the marketing pages and nothing else, and no page that reads the account on the server is on it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ROUTES, SITE_PAGES } from "@/components/site/routes";
import { SESSION_COOKIE, isOpenPage } from "./open-pages";

vi.mock("@clerk/nextjs/server", async (original) => {
  const actual = await original<typeof import("@clerk/nextjs/server")>();
  return { ...actual, clerkMiddleware: () => () => new Response(null) };
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the pages that load no Clerk for a visitor who is not signed in", () => {
  it("are the marketing pages", () => {
    for (const page of ["/", "/pricing", "/about", "/faq", "/sat-scores-for-colleges", "/terms"])
      expect(isOpenPage(page), page).toBe(true);
    expect(isOpenPage("/pricing/")).toBe(true);
    expect(SITE_PAGES.filter((page) => !isOpenPage(page))).toEqual([ROUTES.reserve]);
  });

  it("are never a page with a form of Clerk's, a portal, a payment or an address the site does not have", () => {
    for (const page of [
      "/auth/sign-in",
      "/auth/sign-up",
      "/onboarding",
      "/portal",
      "/dashboard/student",
      "/dashboard/parent",
      "/tutor",
      "/admin",
      "/school",
      "/reserve",
      "/reserve/welcome",
      "/call",
      "/billing",
      "/checkout/start",
      "/join/abc",
      "/family/abc",
      "/appearance",
      "/pricing/extra",
      "/no-such-page",
    ])
      expect(isOpenPage(page), page).toBe(false);
  });

  it("are all pages the launched site's middleware skips Clerk for, so none reads the account on the server", async () => {
    vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
    const { CLERK_SKIP_PATHS, PAGES_WITH_ACCOUNT } = await import("@/middleware");
    expect(
      SITE_PAGES.filter((page) => isOpenPage(page) && !CLERK_SKIP_PATHS.includes(page))
    ).toEqual([]);
    expect(PAGES_WITH_ACCOUNT.filter((page) => isOpenPage(page))).toEqual([]);
  });
});

describe("Clerk's note of a session in this browser", () => {
  it("is read from its cookie, whatever suffix Clerk gives the name", () => {
    expect(SESSION_COOKIE.test("__client_uat=1767000000")).toBe(true);
    expect(SESSION_COOKIE.test("a=b; __client_uat_Ab3dE=1767000000; c=d")).toBe(true);
    expect(SESSION_COOKIE.test("__client_uat=0")).toBe(false);
    expect(SESSION_COOKIE.test("a=b; __client_uat_Ab3dE=0")).toBe(false);
    expect(SESSION_COOKIE.test("not__client_uat=1")).toBe(false);
    expect(SESSION_COOKIE.test("")).toBe(false);
  });
});
