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

    test("a score typed and confirmed in one go is the one that is kept", async ({ page }) => {
      await page.goto("/dev/onboarding");
      await page.getByRole("radio", { name: /student/i }).click();
      await page
        .getByRole("radio", { name: /20\d\d$/ })
        .first()
        .click();
      const score = page.getByRole("spinbutton");
      await expect(score).toHaveAttribute("aria-valuenow", "1000");
      await score.focus();
      await page.keyboard.type("1550");
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await expect(page.getByRole("heading", { name: FINDER.score.headline })).toHaveCount(0);
      await page.goBack();
      await expect(score).toHaveAttribute("aria-valuenow", "1550");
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

    test("the free call says how long it is, names no time zone, and is booked once", async ({
      page,
    }) => {
      const writes = await countWrites(page);
      await page.goto("/call");
      await expect(page.getByText("The call takes 20 minutes.", { exact: true })).toBeVisible();
      await expect(page.locator("#call")).not.toContainText(/Times are in|time zone/i);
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

test.describe("a small phone", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

  test("a tap made before the page's code has come is answered once it has", async ({ page }) => {
    let arrive = () => {};
    const code = new Promise<void>((go) => (arrive = go));
    await page.route(/\/_next\/static\/.*\.js/, async (route) => {
      await code;
      await route.fallback();
    });
    await page.goto("/pricing", { waitUntil: "commit" });
    const menu = page.locator(".hd .menu");
    await menu.click();
    await expect(menu).toHaveAttribute("aria-busy", "true");
    await expect(page.locator("#menu")).toBeHidden();
    arrive();
    await expect(page.locator("#menu")).toBeVisible();
    await expect(menu).not.toHaveAttribute("aria-busy", "true");
  });

  test("a contact message without a name says so where it can be read", async ({ page }) => {
    await page.goto("/contact");
    const message = page.locator("#ct-message");
    await message.fill("Do you have a class on weekends, and can I do everything on a phone?");
    await page.locator(".ct-box button[type=submit]").click();
    const why = page.locator("#ct-name-msg");
    await expect(why).toBeVisible();
    await expect
      .poll(async () => {
        const [line, bar] = [await why.boundingBox(), await page.locator(".ct-bar").boundingBox()];
        return !!line && !!bar && line.y > 0 && line.y + line.height <= bar.y;
      })
      .toBe(true);
  });

  test("the light and dark button never stands on the level check's button", async ({ page }) => {
    await page.goto("/free-practice-test");
    await expect(page.locator("#ks")).toHaveAttribute("data-scrolling", "");
  });
});

test.describe("a phone held sideways", () => {
  test.use({ viewport: { width: 640, height: 360 }, hasTouch: true });

  test("the SAT Program page leaves no part of itself blank", async ({ page }) => {
    await page.goto("/program");
    await expect(page.locator("#ks")).toHaveClass(/ready/);
    // down the page as a thumb goes, each part shown before the next
    await expect(async () => {
      await page.mouse.wheel(0, 180);
      const left = await page.evaluate(() => ({
        end: window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
        blank: [...document.querySelectorAll(".rv:not(.on)")].filter(
          (e) => e.getBoundingClientRect().bottom < window.innerHeight
        ).length,
      }));
      expect(left).toEqual({ end: true, blank: 0 });
    }).toPass({ intervals: [60], timeout: 25_000 });
  });
});

test.describe("a contact message without a connection", () => {
  test("is still there, with its own way to try again, after more typing and a reload", async ({
    page,
  }) => {
    await countWrites(page);
    await page.goto("/contact");
    const message = page.locator("#ct-message");
    await page.locator("#ct-name").fill("Ana");
    await page.locator("#ct-email").fill("ana@example.com");
    await page.context().setOffline(true);
    await expect(async () => {
      await message.fill("Do you have a weekend class?");
      await message.press("Enter");
      await expect(page.getByRole("button", { name: /Try again/ })).toBeVisible({ timeout: 500 });
    }).toPass();
    await message.fill("And on Sundays?");
    await page.context().setOffline(false);
    await page.reload();
    await expect(page.getByText("Do you have a weekend class?")).toBeVisible();
    await expect(page.getByRole("button", { name: /Try again/ })).toBeVisible();
    await expect(message).toHaveValue("And on Sundays?");
  });
});
