// The ways in and the public forms, pressed the way people press them, on a desktop, an iPad and a phone: double
// presses, the browser's own Back, a question whose every answer must be on the screen. From the website round of
// 2027-01-01. Every write is answered here and never reaches the server.
import { expect, test, type Page } from "@playwright/test";
import { FINDER, ONBOARDING_STEPS } from "../../src/app/onboarding/_steps/shared";

const SCREENS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  iPad: { viewport: { width: 820, height: 1180 }, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true },
};

/** A plan-finder answered to the end, as it is kept in the tab. */
const ANSWERS = {
  role: "student",
  satDate: "not_sure",
  score: "1200",
  noScore: false,
  goal: "1400",
  hours: 5,
  study: "on_my_own",
  miss: "average",
  prior: "first_time",
  told: [],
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

    test("with the keyboard alone, every stop can be seen and each new question is gone to", async ({
      page,
    }) => {
      await page.goto("/dev/onboarding");
      const student = page.getByRole("radio", { name: /student/i });
      // the keys work once the page's code is there
      await expect(async () => {
        await student.focus();
        await page.keyboard.press("ArrowDown");
        await expect(page.getByRole("radio", { name: /parent/i })).toBeFocused({ timeout: 500 });
      }).toPass();
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("heading", { name: FINDER.month.headline })).toBeFocused();
      await page.goto("/sat-scores-for-colleges");
      await page.getByLabel("State").focus();
      for (let i = 0; i < 2; i++) await page.keyboard.press("Tab");
      const college = page.locator(".spc-rows tbody button:focus");
      await expect(college).toHaveCSS("outline-style", "solid");
    });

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

    test("making an account says what it agrees to", async ({ page }) => {
      await page.goto("/dev/onboarding");
      await page.evaluate(
        (kept) => sessionStorage.setItem("karman:finder", kept),
        JSON.stringify({ ...ANSWERS, step: ONBOARDING_STEPS.indexOf("plan") })
      );
      await page.reload();
      await page.locator(".ob-plan .btn").click();
      const line = page.getByText(/By making an account, you agree/);
      await expect(line).toBeVisible();
      await expect(line.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
      await expect(line.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
        "href",
        "/privacy"
      );
    });

    test("a reload keeps what was typed for a school's call and for a message", async ({
      page,
    }) => {
      await page.goto("/contact");
      await page.locator("#ct-name").fill("Ana");
      await page.locator("#ct-message").fill("Half a mess");
      await page.reload();
      await expect(page.locator("#ct-name")).toHaveValue("Ana");
      await expect(page.locator("#ct-message")).toHaveValue("Half a mess");
      await page.goto("/schools");
      await page.locator("#call-school").fill("Zzyzx High");
      await page.locator("#call-role").selectOption({ index: 1 });
      const role = await page.locator("#call-role").inputValue();
      await page.reload();
      await expect(page.locator("#call-school")).toHaveValue("Zzyzx High");
      await expect(page.locator("#call-role")).toHaveValue(role);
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
