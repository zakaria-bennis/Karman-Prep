// The parent portal by keyboard, and the way back from a day (2027-01-01).
import { expect, test } from "@playwright/test";
import { SIZES, person, signIn, testDatabase } from "./support/payments";

const db = testDatabase();
test.skip(!db, "needs the local test database");

test.beforeEach(async ({ context, baseURL }) => {
  const parent = await person(db!, "Helen", "parent");
  const kid = await person(db!, "Jamal");
  await db!
    .from("plan_grants")
    .insert({ user_id: kid.clerkId, plan_id: "private-10", source: "admin", source_ref: "e2e" });
  await db!
    .from("parent_student_links")
    .insert({ parent_user_id: parent.id, student_user_id: kid.id });
  await signIn(context, parent, baseURL!);
});

for (const [name, size] of Object.entries(SIZES))
  test.describe(name, () => {
    test.use(size);
    test("Tab finds a Close in the booking sheet, in sight, and it goes back to the button", async ({
      page,
    }) => {
      await page.goto("/dashboard/parent?page=schedule");
      const book = page.getByRole("button", { name: "Book", exact: true }).first();
      const sheet = page.getByRole("dialog");
      // the button answers once the page is awake
      await expect(async () => {
        await book.press("Enter");
        await expect(sheet).toBeVisible({ timeout: 1000 });
      }).toPass();
      await expect(sheet).toBeFocused();
      const close = sheet.getByRole("button", { name: "Close" });
      await expect(async () => {
        await page.keyboard.press("Tab");
        await expect(close).toBeFocused({ timeout: 100 });
      }).toPass();
      expect((await close.boundingBox())!.width).toBeGreaterThan(40);
      await page.keyboard.press("Enter");
      await expect(sheet).toBeHidden();
      await expect(book).toBeFocused();
    });

    test("the ring on the chosen conversation is drawn inside the row that would cut it", async ({
      page,
    }) => {
      await page.goto("/dashboard/parent?page=chat");
      const chosen = page.getByRole("group", { name: "Write to" }).getByRole("button").first();
      await expect(async () => {
        await page.keyboard.press("Tab");
        await expect(chosen).toBeFocused({ timeout: 100 });
      }).toPass();
      await expect(chosen).toHaveCSS("outline-offset", "-3px");
    });

    test("a day opened from the calendar goes back to the calendar", async ({ page }) => {
      test.skip(name === "desktop", "a wide screen shows the calendar with the rest");
      await page.goto("/dashboard/parent?page=progress");
      const tab = page.getByRole("button", { name: "Calendar", exact: true });
      await expect(async () => {
        await tab.click();
        await expect(tab).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
      }).toPass();
      await page.getByRole("button", { name: "Open this day" }).click();
      await expect(page).toHaveURL(/page=day/);
      await page.getByRole("button", { name: "Progress" }).first().click();
      await expect(tab).toHaveAttribute("aria-pressed", "true");
    });
  });
