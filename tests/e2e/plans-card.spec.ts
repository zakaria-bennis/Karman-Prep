import { expect, test, type Browser, type Page } from "@playwright/test";

// The "Every plan" card (founder, 2026-12-09): the Pricing page's own cards, on a card that slides over
// the page, from the right on a laptop or an iPad and up from the bottom on a phone. It is opened from
// the plan-finder's last step ("See every plan"), reached here with invented answers kept in the tab
// (the plan-finder's own session storage), as an invented seeded student (dev_seed_student_mid).
//
// At three sizes, night and day: the card opens, names the plan that fits, scrolls inside itself with
// nothing sideways, holds the page behind still, and closes with Esc and with a tap beside it, focus
// going back to "See every plan". Then the scholarship placard inside it takes Esc first. Pictures and
// two videos of it opening and closing go to plans-card/ (the `plans-card-<part>` artifact).

test.describe.configure({ retries: 0 });
test.setTimeout(90_000);

const OUT = "plans-card";
const SIZES = [
  { width: 1440, height: 900, name: "laptop-1440x900" },
  { width: 1180, height: 820, name: "ipad-landscape-1180x820" },
  { width: 390, height: 844, name: "phone-390x844" },
] as const;
const MODES = ["dark", "light"] as const;

/** Invented answers: a first-timer at 1200 who wants 1400 and studies on their own. */
const ANSWERS = {
  // the last step's place in ONBOARDING_STEPS (src/app/onboarding/_steps/shared.ts), counted from 0
  step: 12,
  role: "student",
  satDate: "not_sure",
  score: "1200",
  noScore: false,
  goal: "1400",
  hours: 6,
  study: "on_my_own",
  miss: "quick",
  prior: "first_time",
};

async function toLastStep(page: Page, mode: "dark" | "light") {
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-dev-as": "dev_seed_student_mid" },
    })
  );
  await page.addLocatorHandler(
    page.getByRole("dialog").filter({ hasText: "Cookie Monster" }),
    (d) => d.getByRole("button", { name: "Essentials only" }).click()
  );
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  await page.addInitScript(
    ([m, a]) => {
      try {
        localStorage.setItem("karman-site-theme", m as string);
        sessionStorage.setItem("karman:claim-seen", "1");
        sessionStorage.setItem("karman:finder", JSON.stringify(a));
      } catch {
        // storage blocked: the test then fails on the missing button, which says so
      }
    },
    [mode, ANSWERS] as const
  );
  await page.goto("/onboarding", { timeout: 45_000 });
  await expect(page.locator("#ks")).toHaveAttribute("data-mode", mode, { timeout: 15_000 });
  const open = page.getByRole("button", { name: "See every plan" });
  await expect(open).toBeVisible({ timeout: 30_000 });
  return open;
}

const card = (page: Page) => page.getByRole("dialog", { name: "Every plan" });

/** Waits for the card's own slide (and anything else one-off inside it) to end; reports whether the
 *  page is asked for reduced motion. */
async function landed(page: Page) {
  return card(page).evaluate(async (d) => {
    const once = d
      .getAnimations({ subtree: true })
      .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime ?? Infinity));
    await Promise.all(once.map((a) => a.finished.catch(() => null)));
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
}

for (const size of SIZES) {
  for (const mode of MODES) {
    test(`Every plan: ${size.name}, ${mode}`, async ({ page }) => {
      await page.setViewportSize(size);
      const open = await toLastStep(page, mode);
      await open.click();
      const box = card(page);
      await expect(box).toBeVisible();
      await expect(box.locator(".pz-card").first()).toBeVisible();
      const still = await landed(page);
      test.info().annotations.push({ type: "reduced motion", description: String(still) });
      // the plan that fits is named, once, on the side that is open
      await expect(box.getByText("Fits you best")).toHaveCount(1);
      // where it sits: against the right edge, or on a phone across the bottom
      const glass = await box.locator(":scope > div").boundingBox();
      expect(glass).not.toBeNull();
      if (size.width > 640) {
        expect(Math.round(glass!.x + glass!.width)).toBe(size.width);
        expect(Math.round(glass!.height)).toBe(size.height);
      } else {
        expect(Math.round(glass!.y + glass!.height)).toBe(size.height);
        expect(Math.round(glass!.width)).toBe(size.width);
      }
      // nothing sideways, in the page or in the card; the page behind is held
      const read = await page.evaluate(() => {
        const body = document.querySelector("dialog[open] div[class*='__body']") as HTMLElement;
        return {
          page: document.documentElement.scrollWidth - window.innerWidth,
          card: body.scrollWidth - body.clientWidth,
          tall: body.scrollHeight > body.clientHeight,
          held: getComputedStyle(document.documentElement).overflow,
        };
      });
      expect(read.page).toBeLessThanOrEqual(0);
      expect(read.card).toBeLessThanOrEqual(0);
      expect(read.held).toBe("hidden");
      await page.screenshot({ path: `${OUT}/${mode}-${size.name}.png` });
      // the other side, scrolled to its foot inside the card
      await box.getByRole("tab", { selected: false }).click();
      await landed(page);
      if (read.tall) await box.locator("div[class*='__body']").evaluate((b) => b.scrollTo(0, 1e6));
      await page.screenshot({ path: `${OUT}/${mode}-${size.name}-other-side.png` });

      // Esc closes, and focus goes back to the button that opened it
      await page.keyboard.press("Escape");
      await expect(box).toBeHidden();
      await expect(open).toBeFocused();
      // the page scrolls again (the browser hides the card and moves focus a moment before it says "close")
      await expect
        .poll(() => page.evaluate(() => document.documentElement.style.overflow))
        .toBe("");

      // a tap beside the card closes it too
      await open.click();
      await expect(box).toBeVisible();
      if (size.width > 640) await page.mouse.click(8, size.height / 2);
      else await page.mouse.click(size.width / 2, 4);
      await expect(box).toBeHidden();
    });
  }
}

test("Every plan: the scholarship placard takes Esc first", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const open = await toLastStep(page, "dark");
  await open.click();
  const box = card(page);
  await box.getByRole("tab", { name: /tutor/i }).click();
  // the badge can be pressed while the picked cohort has a scholarship (otherwise its room is kept)
  const award = box.locator(".pz-award:not([disabled])");
  test.skip((await award.count()) === 0, "no cohort with a scholarship is open today");
  await award.first().click();
  const placard = page.locator(".pz-pop[role=dialog]");
  await expect(placard).toBeVisible();
  // once it has risen, it is fully shown, and it is what a tap at its middle reaches (nothing in the
  // card's scrolling part clips or covers it)
  const seen = await placard.evaluate(async (el) => {
    const once = document
      .getAnimations()
      .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime ?? Infinity));
    await Promise.all(once.map((a) => a.finished.catch(() => null)));
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { opacity: getComputedStyle(el).opacity, reached: !!hit && el.contains(hit) };
  });
  expect(seen).toEqual({ opacity: "1", reached: true });
  await page.screenshot({ path: `${OUT}/dark-laptop-1440x900-scholarship.png` });
  await page.keyboard.press("Escape");
  await expect(placard).toBeHidden();
  await expect(box).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
});

/** A video of the card coming and going, with motion on. */
async function film(browser: Browser, size: (typeof SIZES)[number], mode: "dark" | "light") {
  const context = await browser.newContext({
    viewport: size,
    reducedMotion: "no-preference",
    recordVideo: { dir: `${OUT}/video-${mode}-${size.name}`, size },
  });
  const page = await context.newPage();
  const open = await toLastStep(page, mode);
  await page.waitForTimeout(1200);
  await open.click();
  await expect(card(page)).toBeVisible();
  await page.waitForTimeout(1600);
  await card(page).getByRole("tab", { selected: false }).click();
  await page.waitForTimeout(1600);
  await card(page).getByRole("button", { name: "Close" }).click();
  await expect(card(page)).toBeHidden();
  await page.waitForTimeout(1200);
  await open.click();
  await page.waitForTimeout(1200);
  await page.keyboard.press("Escape");
  await expect(card(page)).toBeHidden();
  await page.waitForTimeout(1200);
  await context.close();
}

test("Every plan: the open and close, filmed on a laptop at night", async ({ browser }) => {
  await film(browser, SIZES[0], "dark");
});

test("Every plan: the open and close, filmed on a phone by day", async ({ browser }) => {
  await film(browser, SIZES[2], "light");
});
