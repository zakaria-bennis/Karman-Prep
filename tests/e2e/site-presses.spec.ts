// The ways in and the public forms, pressed the way people press them, on a desktop, an iPad and a phone: double
// presses, the browser's own Back, a question whose every answer must be on the screen. From the website round of
// 2027-01-01. Every write is answered here and never reaches the server.
import { expect, test, type Page } from "@playwright/test";
import { FINDER } from "../../src/app/onboarding/_steps/shared";

const SCREENS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  iPad: { viewport: { width: 820, height: 1180 }, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true },
};

/** Counts what a page writes, and answers as a server that is slow to reply. */
async function countWrites(page: Page) {
  const writes: string[] = [];
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    if (route.request().headers()["next-action"]) {
      writes.push(new URL(route.request().url()).pathname);
      return; // never answered: the form stays as it is while it sends
    }
    return route.abort();
  });
  return writes;
}

for (const [name, screen] of Object.entries(SCREENS))
  test.describe(name, () => {
    test.use(screen);

    test("the plan-finder offers every test date, and Back goes to the question before", async ({
      page,
    }) => {
      await page.goto("/dev/onboarding");
      await page.getByRole("radio", { name: /student/i }).click();
      const dates = page.getByRole("radio", { name: /20\d\d$/ });
      await expect(dates).toHaveCount(5);
      for (const date of await dates.all()) await expect(date).toBeVisible();
      await dates.first().click();
      await expect(page.getByRole("button", { name: FINDER.score.none })).toBeVisible();
      await page.goBack();
      await expect(dates.first()).toBeVisible();
      await page.goBack();
      await expect(page.getByRole("radio", { name: /student/i })).toBeVisible();
    });

    test("a double press on email stays on the page", async ({ page }) => {
      await page.goto("/auth/sign-in");
      // the dev server's stand-in for Clerk's form (CabinStage.tsx)
      await expect(page.locator("#standin-email")).toBeAttached();
      await page.getByRole("button", { name: "Continue with email" }).dblclick();
      await expect(page.locator("#standin-email")).toBeVisible();
      await expect(page).toHaveURL(/\/auth\/sign-in$/);
    });

    test("signing up says what it agrees to", async ({ page }) => {
      await page.goto("/auth/sign-up");
      const line = page.getByText(/By making an account, you agree/);
      await expect(line).toBeVisible();
      await expect(line.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
      await expect(line.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
        "href",
        "/privacy"
      );
    });

    test("a contact message pressed many times is sent once", async ({ page }) => {
      const writes = await countWrites(page);
      await page.goto("/contact");
      await page.locator("#ct-name").fill("Ana");
      await page.locator("#ct-email").fill("ana@example.com");
      await page.locator("#ct-message").fill("A question about the March class.");
      await page.evaluate(() => {
        const send = document.querySelector<HTMLButtonElement>(".ct-box button[type=submit]")!;
        for (let i = 0; i < 20; i++) send.click();
      });
      await expect(page.locator(".ct-log > div")).toHaveCount(1);
      await expect.poll(() => writes.length).toBe(1);
    });

    test("the free call says how long it is and whose clock it is on, and is booked once", async ({
      page,
    }) => {
      const writes = await countWrites(page);
      await page.goto("/call");
      await expect(page.getByText(/^The call takes 20 minutes\. Times are in .+\.$/)).toBeVisible();
      await page.locator("[name=first]").fill("Ana");
      await page.locator("[name=last]").fill("Silva");
      await page.locator("[name=phone]").fill("5125550100");
      await page.locator("[name=email]").fill("ana@example.com");
      await page.locator(".sp-times [role=radio]").first().click();
      await page.evaluate(() => {
        const send = document.querySelector<HTMLButtonElement>("#call button[type=submit]")!;
        for (let i = 0; i < 20; i++) send.click();
      });
      await expect(page.locator("#call button[type=submit]")).toHaveAttribute("aria-busy", "true");
      expect(writes).toHaveLength(1);
    });
  });
