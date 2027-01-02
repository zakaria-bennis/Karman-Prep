import { expect, test, type Locator, type Page } from "@playwright/test";

// Text size grows everything that is read: a table, the typed answer and the explanation once stayed small
// (wave 1, 2027-01-01).

const CURRENT = "[data-quiz-frame]:not([data-exiting])";

/** How tall it is drawn, whatever makes it so. */
const tall = async (at: Locator) => (await at.boundingBox())!.height;

async function largest(page: Page) {
  await page.getByRole("button", { name: /^More/ }).first().click();
  const larger = page.getByRole("button", { name: /larger/i });
  while (await larger.isEnabled()) await larger.click();
  await page.keyboard.press("Escape");
}

for (const width of [1180, 390])
  test.describe(`${width} wide`, () => {
    test.use({ viewport: { width, height: 844 } });

    test("a table among the answers", async ({ page }) => {
      await page.goto("/?set=instant&q=table");
      const cell = page.locator(`${CURRENT} table td`).first();
      await expect(cell).toBeVisible();
      const before = await tall(cell);
      await largest(page);
      await expect.poll(() => tall(cell)).toBeGreaterThan(before * 1.4);
    });

    test("the typed answer, and the explanation under its title", async ({ page }) => {
      await page.goto("/?set=instant&q=numeric");
      const box = page.getByLabel("Your answer");
      const before = await tall(box);
      await largest(page);
      await expect.poll(() => tall(box)).toBeGreaterThan(before * 1.4);
      await box.fill("11");
      await page.getByRole("button", { name: "Submit", exact: true }).click();
      const line = page.getByText("The ratio is 3 to 2").first();
      await expect(line).toBeVisible();
      const size = await line.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el.firstChild!);
        return range.getClientRects()[0].height;
      });
      // a line of it at the usual size is 16 px of letters
      expect(size).toBeGreaterThan(30);
      // nothing is pushed out of the page
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      ).toBeLessThanOrEqual(0);
    });
  });
