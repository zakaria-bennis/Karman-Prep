// Every step of the guided forms stands whole on one screen: its question, its answers and its button, a
// little above the middle, with nothing to scroll to (founder, 2026-12-27: "The continue button is
// completely off the screen"). One frame holds them all (app/onboarding/_steps/StepFrame.tsx); this opens
// each step on a laptop, a small laptop, a phone in Safari and the smallest phone, and fails when one does
// not fit. The questions are read signed out, on /dev/onboarding, and the reserve welcome's on
// /dev/registration. Reads only: every write is stopped.
import { expect, test, type Page } from "@playwright/test";

const SCREENS = [
  [1440, 789],
  [1280, 700],
  [390, 664],
  [375, 553],
] as const;
/** The plan-finder's steps for a visitor who comes with no account, in order (ONBOARDING_STEPS). */
const STEPS = [
  "hello",
  "role",
  "month",
  "score",
  "goal",
  "gap",
  "math",
  "english",
  "time",
  "study",
  "miss",
  "prior",
  "plan",
];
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

/** The step on screen, measured once it has settled: the reason it does not fit, or "". */
async function misfit(page: Page): Promise<string> {
  await expect(page.locator(".ob-in")).toBeVisible();
  await page.waitForTimeout(700);
  return page.evaluate(() => {
    const h = window.innerHeight;
    const root = document.documentElement;
    const wrong: string[] = [];
    const inside = (name: string, el: Element) => {
      const r = el.getBoundingClientRect();
      if (r.height && (r.top < 0 || r.bottom > h))
        wrong.push(`${name} is at ${Math.round(r.top)} to ${Math.round(r.bottom)} of ${h}`);
    };
    const group = document.querySelector(".ob-in")!;
    inside("the step", group);
    document.querySelectorAll(".ob-in :is(h1, button, a, input, label)").forEach((el) => {
      // the wheel holds every score, most of them out of its window
      if (!el.closest(".ob-wheel > div")) inside(el.textContent?.trim() || el.tagName, el);
    });
    if (root.scrollHeight > h + 1) wrong.push(`the page scrolls by ${root.scrollHeight - h}`);
    if (root.scrollWidth > window.innerWidth) wrong.push("the page scrolls sideways");
    const seg = document.querySelector(".ob-seg")?.getBoundingClientRect();
    const r = group.getBoundingClientRect();
    if (seg && seg.bottom > r.top) wrong.push("the progress lies on the step");
    const middle = (r.top + r.bottom) / 2 / h;
    if (middle < 0.4 || middle > 0.54) wrong.push(`its middle is at ${middle.toFixed(2)}`);
    return wrong.join("; ");
  });
}

for (const [width, height] of SCREENS) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height } });
    test.beforeEach(async ({ page }) => {
      await page.route("**/*", (r) =>
        ["GET", "HEAD"].includes(r.request().method()) ? r.continue() : r.abort()
      );
    });

    test("every question of the plan-finder fits", async ({ page }) => {
      test.setTimeout(180_000);
      const found: Record<string, string> = {};
      await page.goto("/dev/onboarding");
      for (const [step, name] of STEPS.entries()) {
        await page.evaluate(
          (kept) => sessionStorage.setItem("karman:finder", kept),
          JSON.stringify({ ...ANSWERS, step })
        );
        await page.reload();
        const why = await misfit(page);
        if (why) found[name] = why;
      }
      // the account, asked for by the last screen's button
      await page.locator(".ob-plan .btn").click();
      await expect(page.locator(".ob-sso")).toBeVisible();
      const stage = async (name: string) => {
        const why = await misfit(page);
        if (why) found[name] = why;
      };
      await stage("account");
      // the dev server's stand-in for the sign-in service walks the other two (use-account-flow.ts)
      await page.locator(".ob-acct input[type=email]").fill("student@example.com");
      await page.locator(".ob-acct .btn").click();
      await expect(page.locator(".ob-rules")).toBeVisible();
      await stage("password");
      await page.locator(".ob-acct input[name=password]").fill("Made-up words 27!");
      await page.locator(".ob-acct .btn").click();
      await expect(page.locator(".ob-code")).toBeVisible();
      await stage("code");
      expect(found).toEqual({});
    });

    test("every question after a seat is paid for fits", async ({ page }) => {
      const found: Record<string, string> = {};
      await page.goto("/dev/registration");
      const check = async (name: string) => {
        const why = await misfit(page);
        if (why) found[name] = why;
      };
      const next = () => page.locator(".ob-go .btn").click();
      const heading = page.locator(".ob h1");
      // a press before the page's scripts have started does nothing: press until the first question is there
      await check("hello");
      await expect(async () => {
        await next();
        await expect(heading).toBeVisible({ timeout: 2_000 });
      }).toPass();
      for (const name of ["score", "goal"]) {
        await check(name);
        const before = (await heading.textContent()) ?? "";
        await next();
        await expect(page.getByRole("heading", { name: before })).toHaveCount(0);
      }
      await check("gap");
      await next();
      await expect(page.getByRole("radiogroup")).toBeVisible();
      await check("hardest");
      await page.getByRole("radio").first().click();
      await expect(page.getByRole("group").getByRole("button").first()).toBeVisible();
      await check("times");
      await page.getByRole("group").getByRole("button").first().click();
      await next();
      await expect(page.locator(".rs-pill input")).toBeVisible();
      await check("note");
      expect(found).toEqual({});
    });

    test("the choice of a first test fits", async ({ page }) => {
      await page.goto("/onboarding/first-test");
      await expect(page.locator(".ob-tests")).toBeVisible();
      expect(await misfit(page)).toBe("");
    });
  });
}

test("the mouse wheel turns the scores under it, and moves the page anywhere else", async ({
  page,
}) => {
  // short enough that there is a page to move
  await page.setViewportSize({ width: 1280, height: 320 });
  await page.goto("/dev/onboarding");
  await page.evaluate(
    (kept) => sessionStorage.setItem("karman:finder", kept),
    JSON.stringify({ ...ANSWERS, step: 3 })
  );
  await page.reload();
  const wheel = page.getByRole("spinbutton");
  await expect(wheel).toHaveAttribute("aria-valuenow", "1200");
  await page.waitForTimeout(700);
  const score = async () => Number(await wheel.getAttribute("aria-valuenow"));
  await wheel.hover();
  const top = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 120);
  await expect.poll(score).toBeLessThan(1200);
  await page.mouse.wheel(0, -400);
  await expect.poll(score).toBeGreaterThan(1200);
  expect(await page.evaluate(() => window.scrollY)).toBe(top);
  // beside the picker the page itself scrolls
  const kept = await score();
  await page.mouse.move(40, 200);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(top + 50);
  expect(await score()).toBe(kept);
});
