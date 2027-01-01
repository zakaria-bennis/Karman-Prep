// The admin's main paths, on a laptop, an iPad and a phone: find a person and open them, a question that is asked
// before it is answered, windows by keyboard, and the lists that say when there is nobody. Nothing is changed: every
// question here is asked and then left. As the seeded admin, with made-up people.
import { expect, test, type Page } from "@playwright/test";

const SIZES = [
  ["laptop", { viewport: { width: 1440, height: 900 } }],
  ["iPad", { viewport: { width: 820, height: 1180 }, hasTouch: true }],
  ["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
] as const;

/** A route's first compile under `next dev`. */
const FIRST = { timeout: 75_000 };

async function openPerson(page: Page) {
  await page.goto("/admin/people?q=dev-seed-mid");
  const row = page.getByRole("link", { name: /dev-seed-mid@karman\.local/ });
  await expect(row).toBeVisible(FIRST);
  await row.click();
  await expect(
    page.getByRole("definition").filter({ hasText: "dev-seed-mid@karman.local" }).first()
  ).toBeVisible(FIRST);
}

for (const [size, use] of SIZES) {
  test.describe(`admin main paths, ${size}`, () => {
    test.use(use);

    test("a double press never answers the question it opens", async ({ page }) => {
      await openPerson(page);
      const role = page.getByRole("combobox", { name: "Role" });
      await role.selectOption("parent");
      const posts: string[] = [];
      page.on("request", (r) => r.method() === "POST" && posts.push(r.url()));
      await page.getByRole("button", { name: "Change role" }).dblclick();
      // still asking, and nothing was sent
      await expect(page.getByRole("button", { name: "Make parent?" })).toBeVisible();
      expect(posts.filter((u) => u.includes("/admin/"))).toEqual([]);
      // left alone, it stops asking
      await expect(page.getByRole("button", { name: "Change role" })).toBeVisible();
      expect(posts.filter((u) => u.includes("/admin/"))).toEqual([]);
    });

    test("a window takes the keyboard, keeps it, and gives it back", async ({ page }) => {
      await page.goto("/admin/workshops");
      const opener = page.getByRole("button", { name: "Add one" });
      await expect(opener).toBeVisible(FIRST);
      await opener.focus();
      await page.keyboard.press("Enter");
      const sheet = page.getByRole("dialog", { name: "Add a workshop" });
      await expect(sheet).toBeVisible();
      const inside = () => sheet.evaluate((el) => el.contains(document.activeElement));
      await expect.poll(inside).toBe(true);
      for (let i = 0; i < 14; i++) {
        await page.keyboard.press("Tab");
        expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
        expect(await inside()).toBe(true);
      }
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(opener).toBeFocused();
    });

    test("the first Tab stop skips to the page", async ({ page }) => {
      await page.goto("/admin/people");
      await expect(page.getByRole("searchbox").first()).toBeVisible(FIRST);
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: "Skip to content" });
      await expect(skip).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.locator("#admin-page")).toBeFocused();
    });

    test("a search that finds nobody says so, at every stage", async ({ page }) => {
      await page.goto("/admin/leads?q=nobodyhasthisname");
      await expect(page.getByText("Nobody by that name")).toBeVisible(FIRST);
      await page.goto("/admin/people?q=nobodyhasthisname");
      await expect(page.getByText("Nobody by that name")).toBeVisible(FIRST);
    });
  });
}
