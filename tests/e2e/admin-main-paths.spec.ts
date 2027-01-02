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
/** What a person sees: the page's words arrive in a hidden box first, and for a moment both are there. */
const nobody = (page: Page) => page.getByText("Nobody by that name").filter({ visible: true });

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
      await page.getByText("Family, Notes, Account").click();
      await page.getByRole("combobox", { name: "Role" }).selectOption("parent");
      const posts: string[] = [];
      page.on("request", (r) => r.method() === "POST" && posts.push(r.url()));
      await page.getByRole("button", { name: "Change role" }).dblclick();
      // still asking, and nothing was sent
      const question = page.getByRole("dialog", { name: /^Make .* a parent\?$/ });
      await expect(question).toBeVisible();
      // left without an answer, nothing happens
      await page.keyboard.press("Escape");
      await expect(question).toBeHidden();
      expect(posts.filter((u) => u.includes("/admin/"))).toEqual([]);
    });

    test("a window takes the keyboard, keeps it, and gives it back", async ({ page }) => {
      await page.goto("/admin/workshops");
      // the developer badge of `next dev` ("1 issue") takes the keyboard as it pleases; no visitor ever has it
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      const opener = page.getByRole("button", { name: "Add one" });
      await expect(opener).toBeVisible(FIRST);
      await opener.focus();
      await page.keyboard.press("Enter");
      const sheet = page.getByRole("dialog", { name: "Add a workshop" });
      await expect(sheet).toBeVisible();
      const inside = () => sheet.evaluate((el) => el.contains(document.activeElement));
      const onBody = () => page.evaluate(() => document.activeElement === document.body);
      await expect.poll(inside).toBe(true);
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press("Tab");
        // after its last field comes the browser's own bar (the page then says "body"), never what is behind it
        expect((await inside()) || (await onBody())).toBe(true);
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
      await expect(nobody(page)).toBeVisible(FIRST);
      await page.goto("/admin/people?q=nobodyhasthisname");
      await expect(nobody(page)).toBeVisible(FIRST);
    });
  });
}
