// Where Clerk is loaded (components/auth/ClerkWhere.tsx). A marketing page asks for nothing of Clerk when nobody is
// signed in: its code and its own scripts were a fifth of what such a page waited for (speed, 2026-12-29). For
// someone signed in it asks after the page has drawn, so the account circle works. Every other page has Clerk around
// it, as before.
//
// CI has a stand-in Clerk key, so Clerk's own script never arrives here: these read what the page asks for, which
// is the part that changed. Signing in for real is tried by hand, against the real Clerk, before a publish.
import { expect, test, type Page } from "@playwright/test";

/** Everything the page asks of Clerk's own servers: its script first of all. */
function clerkAsks(page: Page) {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).hostname.includes("clerk")) asked.push(request.url());
  });
  return asked;
}

/** The page's own code has taken over: React marks each element it answers for. */
const answers = (page: Page) =>
  page.waitForFunction(() =>
    [...document.querySelectorAll("a[href], button")].some((el) =>
      Object.keys(el).some((key) => key.startsWith("__reactProps"))
    )
  );

test("a marketing page asks for nothing of Clerk when nobody is signed in", async ({ page }) => {
  const asked = clerkAsks(page);
  await page.goto("/pricing");
  await answers(page);
  // the header shows the two ways in, not an account circle
  await expect(page.locator("#ks")).not.toHaveAttribute("data-in", "1");
  await page.waitForTimeout(1500);
  expect(asked).toEqual([]);
});

test("a marketing page asks for Clerk, after it has drawn, when someone is signed in", async ({
  page,
  context,
  baseURL,
}) => {
  // Clerk's own note of a session in this browser (lib/auth/open-pages.ts, SESSION_COOKIE)
  await context.addCookies([{ name: "__client_uat", value: "1767000000", url: baseURL! }]);
  const asked = clerkAsks(page);
  await page.goto("/pricing");
  await answers(page);
  await expect(page.locator("#ks")).toHaveAttribute("data-in", "1");
  await expect(page.locator(".acct")).toBeVisible();
  await expect.poll(() => asked.length).toBeGreaterThan(0);
});

test("a page with an account keeps Clerk around it", async ({ page }) => {
  const asked = clerkAsks(page);
  await page.goto("/onboarding");
  await expect.poll(() => asked.length).toBeGreaterThan(0);
});
