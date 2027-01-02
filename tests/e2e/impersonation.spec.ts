// ============================================================
// E2E — admin impersonation flow (audit issue #17, PR #51).
//
// The dev server boots with DEV_IMPERSONATE_CLERK_ID=dev_seed_admin
// (see playwright.config.ts) so we land as admin without going
// through Clerk. The test then exercises the user-impersonation
// path that PR #51 added:
//
//   1. Find the mid student in /admin/people and press "See the app as them" on the mid
//      student's row.
//   2. The site-wide banner should appear with the target's
//      name + role pill.
//   3. /dashboard/student should render the target's own
//      student portal.
//   4. Click the banner × — cookies clear, admin lands back
//      in /admin/people with no banner.
//
// This is the test that would have caught a granular-impersonate
// regression that the unit/CI gates can't see.
// ============================================================

import { expect, test } from "@playwright/test";

test.describe("admin impersonation", () => {
  test("admin can impersonate a student, see their data, and exit back to admin", async ({
    page,
  }) => {
    // Browser dialogs (the confirm() before impersonation kicks in)
    // must be auto-accepted in the headless run.
    page.on("dialog", (dialog) => dialog.accept());

    // ── 1. Find the mid student in People (by email, stable across reseeds) ──
    await page.goto("/admin/people?q=dev-seed-mid");
    await expect(page.getByRole("heading", { name: "People" }).first()).toBeVisible();
    await page.getByRole("link", { name: /dev-seed-mid@karman\.local/ }).click();
    await expect(page).toHaveURL(/\/admin\/people\/[0-9a-f-]{36}$/);

    // ── 2. See the app as them ─────────────────────────────
    await page.getByRole("button", { name: "See the app as them" }).click();
    // the action and the first build of the page it opens can take most of a minute under next dev
    await page.waitForURL((url) => !url.pathname.startsWith("/admin"), { timeout: 75_000 });

    // ── 3. Banner appears with target's name ───────────────
    // Other parts of the app also use role="status", so match the
    // banner by its text.
    const banner = page.getByRole("status").filter({ hasText: "Admin viewing as" });
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Mid Student");
    await expect(banner).toContainText(/student/i);

    // We should have been redirected to /dashboard/student and
    // the page should render the target's seeded data.
    await expect(page).toHaveURL(/\/dashboard\/student/);
    // The student portal renders for the target, its menu first (Library is on every plan).
    await expect(page).toHaveTitle("Homework | Karman");
    await expect(page.getByRole("button", { name: "Library" }).first()).toBeVisible();

    // ── 4. Navigate to /learn while still impersonated ─────
    // The banner is site-wide so it should follow us. /learn is the Library's old address: its redirect
    // comes after its loading screen has streamed, so Next sends it as a one-second refresh and a
    // redirect in the browser. Wait for that to land on the Library before pressing Exit, or the
    // redirect can overtake Exit's own trip to /admin/people (E2E run 48154142355, first try).
    await page.goto("/learn");
    await page.waitForURL(/\/dashboard\/student\?page=library/, { waitUntil: "load" });
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Mid Student");

    // ── 5. Click the banner × to exit impersonation ────────
    await banner.getByRole("button", { name: /Exit impersonation/i }).click();

    // Lands back in People with no banner.
    await expect(page).toHaveURL(/\/admin\/people/);
    await expect(banner).toHaveCount(0);
  });

  test("stuck student shows the placement-failure banner when impersonated", async ({ page }) => {
    page.on("dialog", (dialog) => dialog.accept());

    await page.goto("/admin/people?q=dev-seed-stuck");
    await page.getByRole("link", { name: /dev-seed-stuck@karman\.local/ }).click();
    await page.getByRole("button", { name: "See the app as them" }).click();
    // the action and the first build of the page it opens can take most of a minute under next dev
    await page.waitForURL((url) => !url.pathname.startsWith("/admin"), { timeout: 75_000 });

    await expect(page).toHaveURL(/\/dashboard\/student/);
    // The stuck student bought the cohort but has no cohort or tutor yet (scripts/seed-dev.mjs), so
    // their portal opens on Homework, which says so (src/app/dashboard/student/_portal/Homework.tsx,
    // data.placementPending). Audit issue #10.
    // A Cohort student's way in comes first (Entry.tsx: the score report or the placement exam);
    // "Later" puts it away, and Homework is under it.
    await page.getByRole("button", { name: "Later" }).click();
    await expect(page.getByText("Matching you with a tutor").first()).toBeVisible();
  });

  test("Exit works before any JavaScript runs: the banner's form posts on its own", async ({
    page,
    browser,
  }) => {
    page.on("dialog", (dialog) => dialog.accept());

    // Start viewing as the mid student the usual way, with JavaScript on.
    await page.goto("/admin/people?q=dev-seed-mid");
    await page.getByRole("link", { name: /dev-seed-mid@karman\.local/ }).click();
    await page.getByRole("button", { name: "See the app as them" }).click();
    // the action and the first build of the page it opens can take most of a minute under next dev
    await page.waitForURL((url) => !url.pathname.startsWith("/admin"), { timeout: 75_000 });
    await expect(page.getByRole("status").filter({ hasText: "Admin viewing as" })).toBeVisible();

    // The same cookies in a browser with JavaScript off: what a press before the page's scripts
    // start looks like to the server.
    const plain = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      javaScriptEnabled: false,
      storageState: await page.context().storageState(),
    });
    try {
      const off = await plain.newPage();
      await off.goto("/learn");
      const banner = off.getByRole("status").filter({ hasText: "Admin viewing as" });
      await expect(banner).toContainText("Mid Student");

      await banner.getByRole("button", { name: /Exit impersonation/i }).click();

      // the server runs the action and redirects; the page that comes back has no banner
      await expect(off).toHaveURL(/\/admin\/people/, { timeout: 75_000 });
      await expect(banner).toHaveCount(0);
      const left = (await plain.cookies()).filter((c) => c.name.startsWith("karman_impersonate_"));
      expect(left).toEqual([]);
    } finally {
      await plain.close();
    }
  });
});
