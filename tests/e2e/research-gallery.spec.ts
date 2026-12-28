// The Research page (company/ResearchSections.tsx, Gallery.tsx, lib/gallery): eight studies in a round museum hall that
// is drawn live. The suite's browser has no WebGL, so what is tested here is the page every visitor can fall back on:
// every word, number and link of the walked one, without the hall. The walk itself is looked at on a real graphics
// card with scripts/dev/museum/page.mjs.
import { expect, test } from "@playwright/test";

test.describe("a device that cannot draw the hall", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });
  test("gets the research as a page", async ({ page }) => {
    await page.goto("/research");
    const hall = page.locator("#top.gl");
    await expect(hall).toHaveAttribute("data-booted", "");
    await expect(hall).not.toHaveAttribute("data-walk", "", { timeout: 40_000 });
    await expect(page.locator("#retrieval h2")).toBeVisible();
    await expect(page.locator(".ft")).toBeAttached();
  });
});

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const)
  test(`the research reads in full without the hall, at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => localStorage.setItem("karman-research-read", "1"));
    await page.goto("/research");
    const hall = page.locator("#top.gl");
    await expect(hall).not.toHaveAttribute("data-walk", "", { timeout: 40_000 });

    const studies = page.locator(".gl-works > li");
    await expect(studies).toHaveCount(8);
    for (const study of await studies.all()) {
      await study.scrollIntoViewIfNeeded();
      await expect(study.locator("h2")).toBeVisible();
      await expect(study.locator(".gl-say > p:not(.gl-src)")).toBeVisible();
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
