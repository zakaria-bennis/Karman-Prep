// Words the admin must be able to read whole, on a laptop, an iPad and a phone (the schools and admin
// sweep, 2027-01-01): a person's email address, the name of a workshop, and the page's name in the
// browser tab. Read only, as the seeded admin.
import { expect, test, type Locator } from "@playwright/test";

const SIZES = [
  ["laptop", { viewport: { width: 1440, height: 900 } }],
  ["iPad", { viewport: { width: 820, height: 1180 }, hasTouch: true }],
  ["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
  ["small phone", { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true }],
] as const;

/** A route's first compile under `next dev`. */
const FIRST = { timeout: 75_000 };

/** How many lines the words take, and whether any are cut off. */
function measure(words: Locator) {
  return words.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
    return { lines: tops.size, cut: el.scrollWidth > el.clientWidth + 1 };
  });
}

for (const [size, use] of SIZES) {
  test.describe(`admin words fit, ${size}`, () => {
    test.use(use);

    test("an email address is never cut in the middle", async ({ page }) => {
      await page.goto("/admin/people?q=dev-seed-mid%40karman.local");
      const row = page.getByRole("link", { name: /dev-seed-mid@karman\.local/ });
      await expect(row).toBeVisible(FIRST);
      await row.click();
      const email = page
        .getByRole("definition")
        .filter({ hasText: "dev-seed-mid@karman.local" })
        .first();
      await expect(email).toBeVisible(FIRST);
      expect(await measure(email)).toEqual({ lines: 1, cut: false });
    });

    test("a workshop's name is shown whole", async ({ page }) => {
      await page.goto("/admin/workshops");
      const rows = page.getByRole("button", { name: /No teacher|No recording|Recorded|Ready/ });
      await expect(rows.first()).toBeVisible(FIRST);
      const cut = await rows.evaluateAll((all) =>
        all.flatMap((row) =>
          [...row.querySelectorAll("*")]
            .filter((el) => el.children.length === 0 && el.textContent?.trim())
            .filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
            .filter((el) => getComputedStyle(el).overflowX !== "visible")
            .map((el) => el.textContent)
        )
      );
      expect(cut).toEqual([]);
    });

    test("a school's window stays on the screen while it asks", async ({ page }) => {
      await page.goto("/admin/schools");
      const manage = page.getByRole("button", { name: "Manage", exact: true }).first();
      await expect(manage).toBeVisible(FIRST);
      const sheet = page.getByRole("dialog").last();
      await expect(async () => {
        await manage.click();
        await expect(sheet).toBeVisible({ timeout: 2_000 });
      }).toPass();
      const fits = () =>
        sheet.evaluate((el) => {
          const edge = el.getBoundingClientRect();
          return {
            inside: el.scrollWidth <= el.clientWidth,
            onScreen: edge.left >= 0 && edge.right <= window.innerWidth,
          };
        });
      const whole = { inside: true, onScreen: true };
      await sheet.getByRole("button", { name: "Mark paid" }).click();
      await expect(sheet.getByRole("button", { name: /^Paid until .*\?$/ })).toBeVisible();
      expect(await fits()).toEqual(whole);
      // the longest an administrator's address may be expected to be, in the question about them
      await sheet.getByRole("button", { name: "Remove", exact: true }).first().click();
      const asks = sheet.getByRole("heading", { name: /^Remove .*\?$/ });
      await expect(asks).toBeVisible();
      await asks.evaluate((el) => {
        el.textContent =
          "Remove wilhelmina.featherstonehaugh.administrator@northwestconsolidatedschooldistrict.example.org?";
      });
      expect(await fits()).toEqual(whole);
    });

    test("no tab of Money is cut, and a long name stays off the amount", async ({ page }) => {
      await page.goto("/admin/money?tab=pay");
      const tabs = page.getByRole("navigation", { name: "Money" });
      await expect(tabs).toBeVisible(FIRST);
      expect(await tabs.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      const line = page.locator("details > summary").first();
      await expect(line).toBeVisible(FIRST);
      const apart = await line.evaluate((el) => {
        const [name, sum] = [el.querySelector("span")!, el.querySelector("small")!];
        name.textContent = "Wilhelmina-Alexandrina Featherstonehaugh-Cholmondeley";
        const words = document.createRange();
        words.selectNodeContents(name);
        return words.getBoundingClientRect().right <= sum.getBoundingClientRect().left;
      });
      expect(apart).toBe(true);
    });

    test("the browser tab names the page once", async ({ page }) => {
      await page.goto("/admin/emails");
      await expect(page).toHaveTitle("Emails | Karman admin", FIRST);
    });
  });
}
