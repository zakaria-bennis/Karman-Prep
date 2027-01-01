import { expect, test, type Page } from "@playwright/test";

// Next pressed twice to be sure. The question in between was never seen, and on the last question the second
// press landed on Submit, which stands in the same place: a whole module handed in unchecked.

const finished = (page: Page) =>
  page.evaluate(() => (globalThis as { __finish?: string }).__finish ?? null);

const SCREENS = [
  { name: "phone", width: 390, height: 844 },
  { name: "ipad", width: 820, height: 1180 },
  { name: "laptop", width: 1440, height: 900 },
];

for (const { name, width, height } of SCREENS) {
  test(`Next pressed twice goes one question on (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?set=end&length=6&world=0");
    const next = page.getByRole("button", { name: "Next", exact: true });
    await next.click({ clickCount: 2, delay: 20 });
    await expect(page.getByRole("button", { name: "Question 2 of 6" })).toBeVisible();
    // pressed again for itself, it goes on
    await expect(async () => {
      await next.click();
      await expect(page.getByRole("button", { name: "Question 3 of 6" })).toBeVisible({
        timeout: 200,
      });
    }).toPass({ timeout: 2000 });
  });

  test(`Next pressed twice slowly goes one question on (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?set=end&length=6&world=0");
    const next = page.getByRole("button", { name: "Next", exact: true });
    await expect(next).toBeVisible();
    // a slow double click, by the page's own clock
    await next.evaluate(async (el: HTMLElement) => {
      const pressed = performance.now();
      el.click();
      while (performance.now() - pressed < 330) await new Promise((r) => setTimeout(r, 5));
      el.click();
    });
    await expect(page.getByRole("button", { name: "Question 2 of 6" })).toBeVisible();
  });

  for (const how of ["click", "Enter"] as const)
    test(`Review pressed twice submits nothing (${name}, ${how})`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/?set=end&length=1&world=0");
      const review = page.getByRole("button", { name: "Review", exact: true });
      if (how === "click") await review.click({ clickCount: 3, delay: 30 });
      else {
        await review.focus();
        for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
      }
      await expect(page.getByRole("heading", { name: "Check your work" })).toBeVisible();
      const submit = page.getByRole("button", { name: "Submit section" });
      await expect(submit).toBeVisible();
      expect(await finished(page)).toBeNull();
      // pressed for itself a moment later, it submits
      await expect(async () => {
        if (await submit.isVisible()) await submit.click({ timeout: 500 });
        expect(await finished(page)).toBe("submit");
      }).toPass({ timeout: 3000 });
    });
}
