// ============================================================
// E2E — Inspector worklist + detail-page smoke tests.
//
// The Inspector is the admin's primary surface for triaging
// audit-and-grader findings on the question bank. The flow has
// grown significantly (PR #118 → #129). The page is called "Problems found":
//   · Worklist with severity/source/category/source_pdf filters
//   · Multi-select + bulk actions (resolve/accept/flag)
//   · Detail page with view + edit modes, history pane, action bar
//   · Re-run checks, Apply Pro's answer, figure replace
//
// This spec is a thin smoke test that catches "did the page
// even mount" regressions — clicks the most-trafficked elements
// and asserts nothing throws or 500s. Deeper assertions
// (e.g. "Apply Pro's answer flips correct_answer") live in unit
// tests for the underlying server actions.
//
// Runs against the dev server with DEV_IMPERSONATE_CLERK_ID=
// dev_seed_admin (set by playwright.config.ts). The bank may
// be empty in the seed DB; the test handles both states.
// ============================================================

import { expect, test, type Page } from "@playwright/test";

/** The page's own name is the sign that it is up. */
const settled = (page: Page) =>
  expect(page.getByRole("heading", { name: "Problems found", exact: true })).toBeVisible();

/** The number over a total's words: "0" over "Questions with a problem". */
const total = (page: Page, words: string) =>
  page
    .locator(".wb-stat")
    .filter({ has: page.getByText(words, { exact: true }) })
    .locator("b");

test.describe("admin Inspector", () => {
  test("worklist page loads with header + nav chrome", async ({ page }) => {
    await page.goto("/admin/questions/inspect");
    await settled(page);

    // the bar's way back leads to the menu place the tool belongs to
    const backLink = page.getByRole("link", { name: "Back to Questions" });
    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/admin/bank");

    // The numbers vary by database; each total is there, and is a number.
    for (const words of ["Questions with a problem", "Problems in total", "Kinds of problem"])
      await expect(total(page, words)).toHaveText(/^[\d,]+$/);
  });

  test("worklist shows either an empty state or at least one row", async ({ page }) => {
    await page.goto("/admin/questions/inspect");
    await settled(page);

    const found = total(page, "Questions with a problem");
    await expect(found).toHaveText(/^[\d,]+$/);
    const rows = page.locator("table tbody tr");
    // The worklist is empty if and only if the total says 0, and then it says so.
    if ((await found.innerText()) === "0") {
      await expect(page.getByText("No question matches.")).toBeVisible();
      await expect(rows).toHaveCount(0);
    } else {
      await expect(rows.first()).toBeVisible();
    }
  });

  test("worklist filters are reachable", async ({ page }) => {
    await page.goto("/admin/questions/inspect");
    await settled(page);

    // Severity is a row of tabs (a labelled group); the others are labelled selects.
    const severity = page.getByRole("group", { name: "Severity" });
    for (const name of ["All severities", "Blocking only", "Warning and up", "Notice only"])
      await expect(severity.getByRole("button", { name, exact: true })).toBeVisible();
    for (const name of ["Source", "Category", "Domain", "Source PDF"])
      await expect(page.getByRole("combobox", { name, exact: true })).toBeVisible();
  });

  test("URL-synced filters land on the worklist + persist on reload", async ({ page }) => {
    // A filter in the address is the one that is on: links from the totals page lead here.
    const blocking = page.getByRole("button", { name: "Blocking only", exact: true });
    const domain = page.getByRole("combobox", { name: "Domain", exact: true });
    const kept = async () => {
      await settled(page);
      await expect(blocking).toHaveAttribute("aria-pressed", "true");
      await expect(domain).toHaveValue("algebra");
      await expect(page).toHaveURL(/severity=BLOCKING/);
      await expect(page).toHaveURL(/domain=algebra/);
      // the totals stay, whatever is filtered
      await expect(total(page, "Kinds of problem")).toHaveText(/^[\d,]+$/);
    };
    await page.goto("/admin/questions/inspect?severity=BLOCKING&domain=algebra");
    await kept();
    await page.reload();
    await kept();
  });
});
