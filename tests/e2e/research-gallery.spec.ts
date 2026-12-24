// The Research page (company/ResearchSections.tsx, Gallery.tsx, lib/gallery): eight studies in a hall the visitor
// walks through. The suite draws no WebGL, so here the page has to turn itself into the reading version, with every
// word, number and link of the walked one. The walk's own path is tested in lib/gallery/plan.test.ts.
import { expect, test } from "@playwright/test";

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const)
  test(`the research reads in full without the hall, at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/research");
    const hall = page.locator("#top.gl");
    await expect(hall).not.toHaveAttribute("data-walk", "", { timeout: 40_000 });

    const studies = page.locator(".gl-works > li");
    await expect(studies).toHaveCount(8);
    for (const study of await studies.all()) {
      await study.scrollIntoViewIfNeeded();
      await expect(study.locator("h2")).toBeVisible();
      await expect(study.locator(".gl-karman")).toBeVisible();
      await expect(study.locator(".gl-src a")).toHaveAttribute("href", /^https:\/\/doi\.org\/10\./);
      const still = study.locator(".gl-still:visible");
      await expect(still).toHaveCount(1);
      await expect
        .poll(() => still.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth))
        .toBeGreaterThan(0);
    }
    /* a study named in the week leads to that study */
    await page.locator('#week a[href="#mixed"]').click();
    await expect(page.locator("#mixed h2")).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    ).toBeLessThanOrEqual(0);
  });

test("held still, the research is read and the hall is not offered", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/research");
  await expect(page.locator("#top.gl")).not.toHaveAttribute("data-walk", "");
  await expect(page.locator(".gl-rail")).toBeHidden();
  await expect(page.locator("#ai h2")).toBeAttached();
});
