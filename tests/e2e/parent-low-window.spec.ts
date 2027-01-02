// The parent portal in a low window (a phone on its side, or text at 200%): nothing a parent types in or reaches with
// the Tab key stands under the bar at the bottom (2027-01-01).
import { expect, test, type Page } from "@playwright/test";
import { payPath, payToken } from "@/lib/checkout/pay-link";
import { PAY_LINK_SECRET, person, signIn, testDatabase } from "./support/payments";

const db = testDatabase();
test.skip(!db, "needs the local test database");

/** Where the bar starts, and where the control with the focus ends. */
const places = (page: Page) =>
  page.evaluate(() => {
    const on = document.activeElement;
    const bar = [...document.querySelectorAll("nav")]
      .map((n) => n.getBoundingClientRect())
      .find((r) => r.top > innerHeight / 2);
    // not the bar's own buttons, and not the development badge
    const ours = on && on !== document.body && !on.closest("nav") && !on.tagName.includes("-");
    return { bar: bar?.top ?? 0, end: ours ? on.getBoundingClientRect().bottom : 0 };
  });

for (const [name, width, height] of [
  ["200%", 720, 450],
  ["phone on its side", 844, 390],
] as const)
  test.describe(name, () => {
    test.use({ viewport: { width, height }, contextOptions: { reducedMotion: "reduce" } });

    test.beforeEach(async ({ context, baseURL }) => {
      const parent = await person(db!, "Helen", "parent");
      const kid = await person(db!, "Jamal");
      await db!
        .from("plan_grants")
        .insert({ user_id: kid.clerkId, plan_id: "pro", source: "admin", source_ref: "e2e" });
      await db!
        .from("parent_student_links")
        .insert({ parent_user_id: parent.id, student_user_id: kid.id });
      await signIn(context, parent, baseURL!);
    });

    test("the box to write in stands above the bar", async ({ page }) => {
      await page.goto("/dashboard/parent?page=chat");
      const box = page.getByPlaceholder(/^Write to/);
      await box.fill("Who pays for this plan?");
      const at = await places(page);
      expect(at.bar).toBeGreaterThan(0);
      expect(at.end).toBeLessThanOrEqual(at.bar);
    });

    test("the price of the length picked with the arrow keys is above the pay button", async ({
      page,
    }) => {
      const kid = await person(db!, "Ethan");
      await page.goto(payPath(payToken(kid.id, PAY_LINK_SECRET)!));
      const picked = page.getByRole("radio", { checked: true });
      await expect(picked).toBeVisible();
      for (let i = 0; i < 12 && !(await picked.evaluate((e) => e === document.activeElement)); i++)
        await page.keyboard.press("Tab");
      await expect(picked).toBeFocused();
      for (const key of ["ArrowRight", "ArrowRight", "ArrowLeft"]) {
        await page.keyboard.press(key);
        await expect(picked).toBeFocused();
        const price = (await page.locator("[aria-live=polite]").first().boundingBox())!;
        const button = (await page.getByRole("button", { name: /Start the free/ }).boundingBox())!;
        expect(price.y).toBeGreaterThan(0);
        expect(price.y + 40).toBeLessThanOrEqual(button.y);
      }
    });

    test("a control reached with the Tab key stops above the bar", async ({ page }) => {
      await page.goto("/dashboard/parent?page=account");
      await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
      let reached = 0;
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press("Tab");
        const at = await places(page);
        if (at.end) reached++;
        expect(at.end).toBeLessThanOrEqual(at.bar);
      }
      expect(reached).toBeGreaterThan(8);
    });
  });
