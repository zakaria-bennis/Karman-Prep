// The admin portal's most-used pages (admin sweep, 2026-12-09), on a laptop (1440 wide) and on a
// phone (390 wide, touch), as the seeded admin (playwright.config.ts: dev_seed_admin, in CI's own
// database). Each page: shows its heading, scrolls no way sideways and logs no console error.
// Read only: nothing here presses a button that writes, sends or charges.
import { expect, test, type Page } from "@playwright/test";

/** [path, the heading the portal frame shows for it (nav.ts titleOf)] */
const PAGES: Array<[string, string]> = [
  ["/admin", "Today"],
  ["/admin/people", "People"],
  ["/admin/applications", "Applications"],
  ["/admin/money", "Money"],
  ["/admin/cohorts", "Classes"],
  ["/admin/private", "Private"],
  ["/admin/bank", "Questions"],
  ["/admin/claims", "Claims"],
  ["/admin/leads", "Leads"],
  ["/admin/settings", "Settings"],
];
// and one person's page (the seeded Private student, "Mid Student")
const PERSON_EMAIL = "dev-seed-mid@karman.local";

// Console lines this check ignores, each impossible for a real admin on the live site:
// - Clerk's init sentence and anything a page loads from the placeholder Clerk host: the E2E job signs
//   in through /dev/as and runs with a placeholder Clerk key (.github/workflows/e2e.yml) whose host,
//   placeholder.clerk.accounts.dev, is no real Clerk instance; the live site has its real key.
// - The WebGL context line: the suite turns WebGL off (playwright.config.ts NO_WEBGL); a real browser
//   has it.
// Each ignored line is printed to the job log with its source address, so it stays attributed.
const CLERK_INIT =
  "ClerkJS: Something went wrong initializing Clerk in development mode. We were unable to attribute this request to an instance running on Clerk.";
const PLACEHOLDER_CLERK_HOST = "placeholder.clerk.accounts.dev";
const NO_WEBGL_LINE = "Error creating WebGL context";

function hostOf(url: string | undefined) {
  try {
    return url ? new URL(url).hostname : "";
  } catch {
    return "";
  }
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    const from = m.location().url ?? "";
    const line = `${text.slice(0, 200)} (from ${from || "?"})`;
    if (
      text.includes(CLERK_INIT) ||
      hostOf(from) === PLACEHOLDER_CLERK_HOST ||
      text.includes(NO_WEBGL_LINE)
    ) {
      console.log(`[admin-pages] ignored: ${line}`);
      return;
    }
    errors.push(line);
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
      // one person's page has its own name, with the way back to the list before it
      await check(page, errors, "a person", "Person");
      await expect(page.getByRole("link", { name: "Back to People" })).toBeVisible();
    });
  });
}
