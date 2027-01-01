import { expect, test } from "@playwright/test";

// A tablet or a phone that is turned keeps its question in sight (wave 1, 2027-01-01: it blurred until the
// next tap, with an exam's clock running).
for (const [name, up, side] of [
  ["iPad", { width: 820, height: 1180 }, { width: 1180, height: 820 }],
  ["phone", { width: 390, height: 844 }, { width: 844, height: 390 }],
] as const)
  test(`${name}: the question stays in sight when it is turned`, async ({ page }) => {
    await page.setViewportSize(up);
    await page.goto("/?set=instant&q=rw");
    const shell = page.locator("[data-quiz-shell]");
    await expect(page.getByRole("radiogroup")).toBeVisible();
    for (const [from, to] of [
      [up, side],
      [side, up],
    ]) {
      // the last press is where the turned screen has no room
      await page.mouse.click(from.width - 4, from.height - 120);
      await page.setViewportSize(to);
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      );
      await expect(shell).toBeVisible();
      await expect(page.locator("[data-masked]")).toHaveCount(0);
    }
  });
