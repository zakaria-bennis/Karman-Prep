// The admin portal's ten most-used pages (admin sweep, 2026-12-09), on a laptop (1440 wide) and on a
// phone (390 wide, touch), as the seeded admin (playwright.config.ts: dev_seed_admin, in CI's own
// database). Each page: shows its heading, scrolls no way sideways and logs no console error.
// Read only: nothing here presses a button that writes, sends or charges.
import { expect, test, type Page } from "@playwright/test";

/** [path, the heading the portal frame shows for it (nav.ts titleOf)] */
const PAGES: Array<[string, string]> = [
  ["/admin", "Today"],
  ["/admin/people", "People"],
  ["/admin/money", "Money"],
  ["/admin/cohorts", "Classes"],
  ["/admin/private", "Private"],
  ["/admin/bank", "Questions"],
  ["/admin/claims", "Claims"],
  ["/admin/leads", "Leads"],
  ["/admin/settings", "Settings"],
];
// the tenth: one person's page (the seeded Private student, "Mid Student")
const PERSON_EMAIL = "dev-seed-mid@karman.local";

// Lines that are not the page's errors: next dev's own tooling; the CI suite's placeholder Clerk key
// (Clerk's script cannot reach a real instance, so it logs an init error and its requests answer
// 400); and the WebGL context the suite turns off on purpose (playwright.config.ts NO_WEBGL)
const NOISE =
  /React DevTools|Fast Refresh|\[HMR\]|webpack-hmr|ClerkJS: Something went wrong initializing Clerk|Error creating WebGL context/;
const NOISE_FROM = /clerk/i;

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() !== "error" || NOISE.test(m.text())) return;
    if (NOISE_FROM.test(m.location().url ?? "")) return;
    errors.push(`${m.text().slice(0, 200)} (${m.location().url ?? "?"})`);
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 200)}`));
  return errors;
}

async function check(page: Page, errors: string[], name: string, heading: string) {
  await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible({
    timeout: 75_000, // a route's first compile under next dev
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(sideways, `${name}: sideways scroll`).toBeLessThanOrEqual(1);
  expect(errors, `${name}: console errors`).toEqual([]);
  errors.length = 0;
}

async function openPerson(page: Page) {
  await page.goto(`/admin/people?q=${encodeURIComponent(PERSON_EMAIL)}`);
  const row = page.getByRole("link", { name: new RegExp(PERSON_EMAIL.replace(/[.]/g, "\\.")) });
  await expect(row).toBeVisible({ timeout: 75_000 });
  await row.click();
  await expect(page).toHaveURL(/\/admin\/people\/[0-9a-f-]{36}$/);
}

for (const [size, use] of [
  ["laptop 1440", { viewport: { width: 1440, height: 900 } }],
  ["phone 390", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
] as const) {
  test.describe(`admin pages, ${size}`, () => {
    test.use(use);
    test.setTimeout(300_000);

    test("ten most-used pages: heading, no sideways scroll, no console error", async ({ page }) => {
      const errors = watchErrors(page);
      for (const [path, heading] of PAGES) {
        await page.goto(path);
        await check(page, errors, path, heading);
      }
      await openPerson(page);
      await check(page, errors, "a person", "People");
    });
  });
}
