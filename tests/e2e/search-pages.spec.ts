// ============================================================
// The pages made to be found in search: a score is measured on the page itself, each country's page knows
// its own address, and an address with no page is a 404. CI is always signed in as the seeded admin, who has
// a portal, so the way on to the plan-finder is covered in search-pages.test.tsx, not here.
// ============================================================

import { expect, test } from "@playwright/test";

/** Types until the page's own scripts have started and the answer follows. */
async function typeScore(page: import("@playwright/test").Page, score: string, then: RegExp) {
  await expect(async () => {
    await page.getByLabel("Your SAT score").first().fill("");
    await page.getByLabel("Your SAT score").first().fill(score);
    await expect(page.getByRole("button", { name: then })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
}

test("a country page measures a score and sets a goal", async ({ page }) => {
  await page.goto("/sat-prep/pakistan");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SAT prep in Pakistan");
  await typeScore(page, "1250", /Habib University: 150 points to go/);
  await page.getByRole("button", { name: /Habib University/ }).click();
  await expect(page.getByText("Habib University: 150 points to go.")).toBeVisible();
});

test("the college list opens on its own row and takes a college as the goal", async ({ page }) => {
  await page.goto("/sat-scores-for-colleges");
  await expect(async () => {
    await page.getByRole("button", { name: /Rice University/ }).click({ timeout: 2_000 });
    await expect(page.getByText(/The average at Rice University is/)).toBeVisible({
      timeout: 2_000,
    });
  }).toPass({ timeout: 60_000 });
});

test("the French page is a page of its own, and the two versions name each other", async ({
  page,
}) => {
  await page.goto("/sat-prep/morocco/fr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Passer le SAT au Maroc");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/sat-prep\/morocco\/fr$/
  );
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
    "href",
    /\/sat-prep\/morocco$/
  );
});

test("an address with no page is not found", async ({ request }) => {
  for (const path of ["/sat-prep/atlantis", "/sat-prep/kenya/fr"])
    expect((await request.get(path)).status(), path).toBe(404);
});
