// ============================================================
// The college scores page: a college on its list becomes the goal. The pages by country and by state are gone, and
// their old addresses open the home page. CI is always signed in as the seeded admin, who has
// a portal, so the way on to the plan-finder is covered in search-pages.test.tsx, not here.
// ============================================================

import { expect, test } from "@playwright/test";

test("the college list opens on its own row and takes a college as the goal", async ({ page }) => {
  await page.goto("/sat-scores-for-colleges");
  await expect(async () => {
    await page.getByRole("button", { name: /Rice University/ }).click({ timeout: 2_000 });
    await expect(page.getByText(/The average at Rice University is/)).toBeVisible({
      timeout: 2_000,
    });
  }).toPass({ timeout: 60_000 });
});

test("an old country or state address opens the home page for good", async ({ request }) => {
  for (const path of ["/sat-prep", "/sat-prep/morocco/fr/us-universities", "/sat-scores/florida"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(308);
    expect(res.headers().location, path).toBe("/");
  }
});
