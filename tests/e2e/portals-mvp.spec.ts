// ============================================================
// E2E — the overnight MVP click-through (2026-11-12).
//
// Walks every public page and every portal the way a visitor,
// student, parent, tutor and admin would, so a broken route or a
// page that throws shows up in CI before anyone opens a preview.
//
// The dev server boots as dev_seed_admin (playwright.config.ts).
// Each role is reached the way admins really do it: find the person
// in the admin portal's People and press "See the app as them", as in
// impersonation.spec.ts.
// ============================================================

import { expect, test, type Page } from "@playwright/test";

const SITE_PAGES = [
  "/",
  "/program",
  "/private-tutoring",
  "/pricing",
  "/guarantee",
  "/about",
  "/faq",
  "/research",
  "/schools",
  "/for-tutors",
  "/teach",
  "/contact",
  "/terms",
  "/refunds",
  "/privacy",
  "/cookies",
];

/** Collect uncaught page errors so a page that renders but throws still fails. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function impersonate(page: Page, email: string) {
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(`/admin/people?q=${encodeURIComponent(email)}`);
  const row = page.getByRole("link", { name: new RegExp(email.replace(/[.]/g, "\\.")) });
  await expect(row).toBeVisible();
  await row.click();
  await expect(page).toHaveURL(/\/admin\/people\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "See the app as them" }).click();
  // the action and the first build of the page it opens can take most of a minute under next dev
  await page.waitForURL((url) => !url.pathname.startsWith("/admin"), { timeout: 75_000 });
  await expect(page.getByRole("status").filter({ hasText: "Admin viewing as" })).toBeVisible();
}

test.describe("public site", () => {
  for (const path of SITE_PAGES) {
    test(`${path} renders with one main heading`, async ({ page }) => {
      const errors = watchErrors(page);
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      expect(errors).toEqual([]);
    });
  }
});

test.describe("cookie note", () => {
  // The note only shows where the law asks for opt-in (EU and the like).
  test.use({ extraHTTPHeaders: { "cf-ipcountry": "DE" } });

  /** The note waits until the page's opening has been scrolled past. */
  const askedOn = async (page: Page, path: string) => {
    const asked = page.waitForResponse((r) => r.url().endsWith("/api/consent") && r.ok());
    await page.goto(path);
    await asked;
    await page.evaluate(() =>
      window.scrollTo({ top: window.innerHeight / 2, behavior: "instant" })
    );
    return page.getByRole("dialog").filter({ hasText: "Cookie Monster" });
  };

  test("Essentials only saves a no and the note leaves", async ({ page, context }) => {
    const note = await askedOn(page, "/about");
    await expect(note).toBeVisible();
    await expect(note.getByRole("button", { name: "Allow all" })).toBeVisible();
    await note.getByRole("button", { name: "Essentials only" }).click();
    await expect(note).toHaveCount(0);
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === "karman_replay_consent")?.value).toBe("no");
  });

  test("Allow all saves a yes", async ({ page, context }) => {
    const note = await askedOn(page, "/faq");
    await note.getByRole("button", { name: "Allow all" }).click();
    await expect(note).toHaveCount(0);
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === "karman_replay_consent")?.value).toBe("yes");
  });
});

test.describe("no cookie note where none is needed", () => {
  // Texas has no opt-in law, so the note stays away and replay follows the site default. The page
  // itself is built once for everyone; the region is asked for after it loads (/api/consent).
  test.use({ extraHTTPHeaders: { "cf-ipcountry": "US", "cf-region-code": "TX" } });

  test("a built page shows no note in Texas", async ({ page }) => {
    const asked = page.waitForResponse((r) => r.url().endsWith("/api/consent") && r.ok());
    await page.goto("/about");
    expect(await (await asked).json()).toEqual({ state: "banner_hidden" });
    await expect(page.getByRole("dialog").filter({ hasText: "Cookie Monster" })).toHaveCount(0);
  });
});

test.describe("cookie page", () => {
  test("the choice can be changed later on /cookies", async ({ page, context }) => {
    await page.goto("/cookies");
    const choice = page.locator(".consent-choice");
    await choice.getByRole("button", { name: "Essentials only" }).click();
    await expect(choice).toContainText("You chose Essentials only.");
    await choice.getByRole("button", { name: "Allow all" }).click();
    await expect(choice).toContainText("You chose Allow all.");
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === "karman_replay_consent")?.value).toBe("yes");
  });
});

test.describe("student portal", () => {
  test("the portal's Progress, Library, Mistake Log, Rewards and Account views open", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await impersonate(page, "dev-seed-mid@karman.local");
    await expect(page).toHaveURL(/\/dashboard\/student/);
    await expect(page).toHaveTitle("Homework | Karman");

    // the portal is one page; each view opens with ?page=, and names the tab, so a screen reader hears which one came
    for (const [view, name] of [
      ["progress", "Progress"],
      ["library", "Library"],
      ["mistakes", "Mistake Log"],
      ["rewards", "Rewards"],
      // on a computer the account opens on its first part
      ["account", "Profile"],
    ]) {
      const response = await page.goto(`/dashboard/student?page=${view}`);
      expect(response?.status(), view).toBe(200);
      await expect(page).toHaveTitle(`${name} | Karman`);
    }
    expect(errors).toEqual([]);
  });
});

test.describe("parent portal", () => {
  // The parent portal was rebuilt on 2026-11-29: one page, each view opened with ?page=.
  test("home, progress, guarantee, chat, schedule and account open", async ({ page }) => {
    const errors = watchErrors(page);
    await impersonate(page, "dev-seed-parent@karman.local");
    await page.goto("/dashboard/parent");
    await expect(page).toHaveURL(/\/dashboard\/parent/);
    await expect(page).toHaveTitle(/Parent portal/);
    for (const view of ["progress", "guarantee", "chat", "schedule", "account"]) {
      const response = await page.goto(`/dashboard/parent?page=${view}`);
      expect(response?.status(), view).toBe(200);
      await expect(page).toHaveTitle(/Parent portal/);
    }
    expect(errors).toEqual([]);
  });
});

test.describe("tutor portal", () => {
  // The tutor portal was rebuilt on 2026-11-30: one page, each view opened with ?page=. The seeded
  // tutor is a Karman tutor, so the menu is Today, Students, Schedule, Chat and Pay.
  test("the tutor sees their students and every page opens", async ({ page }) => {
    const errors = watchErrors(page);
    await impersonate(page, "dev-seed-tutor@karman.local");
    await page.goto("/tutor");
    await expect(page).toHaveTitle(/Tutor portal/);
    await page.goto("/tutor?page=students");
    await expect(page.locator("body")).toContainText("Mid Student");
    for (const view of ["today", "schedule", "chat", "pay", "account"]) {
      const response = await page.goto(`/tutor?page=${view}`);
      expect(response?.status(), view).toBe(200);
      await expect(page).toHaveTitle(/Tutor portal/);
    }
    expect(errors).toEqual([]);
  });
});

test.describe("admin portal", () => {
  test("Today and Money open", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Today", exact: true }).first()).toBeVisible();
    await expect(page.getByText("Money in", { exact: true }).first()).toBeVisible();
    await page.goto("/admin/money");
    await expect(page.getByText("Net revenue").first()).toBeVisible();
    expect(errors).toEqual([]);
  });
});
