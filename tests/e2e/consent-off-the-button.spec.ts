// A first-time visitor on a phone can press a guided form's Continue without touching the cookie card
// (website sweep, 2026-12-09). The card sat over the reserve welcome's Continue and the link under the gap
// line at 390 wide, until answered (Playwright: it "intercepts pointer events"). It is not asked on the
// guided forms now (NO_CARD in components/consent/ReplayConsentBanner.tsx); the marketing pages still ask.
//
// /reserve/welcome shows the seat questions only for a paid seat, and CI seeds none, so the questions are
// read on /dev/registration, which renders the same RegistrationFlight with a made-up student. Reads only:
// every write is stopped, and the browser's native form navigation too.
import { expect, test, type Locator, type Page } from "@playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  // the card is asked where the law wants opt-in (and wherever the country is unknown, as in CI)
  extraHTTPHeaders: { "cf-ipcountry": "DE" },
});

const cardOf = (page: Page) => page.getByRole("dialog").filter({ hasText: "Cookie Monster" });

async function readOnly(page: Page) {
  await page.route("**/*", (r) =>
    ["GET", "HEAD"].includes(r.request().method()) ? r.continue() : r.abort()
  );
}

/** The element at the centre of `target` is `target` itself (or inside it): nothing lies on top. */
async function centreIsFree(target: Locator) {
  await target.scrollIntoViewIfNeeded();
  return target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit !== null && (hit === el || el.contains(hit));
  });
}

test("the seat questions: no card, and Continue takes the press", async ({ page }) => {
  await readOnly(page);
  await page.goto("/dev/registration?score=1");
  await page.evaluate(() => document.addEventListener("submit", (e) => e.preventDefault(), true));
  const go = page.locator("form button[type=submit].btn").first();
  await expect(go).toBeVisible();
  await expect(cardOf(page)).toHaveCount(0);
  expect(await centreIsFree(go)).toBe(true);
  const say = page.locator(".ob-moment .ob-say");
  const before = (await say.textContent()) ?? "";
  // a real press: Playwright refuses it if anything covers the button
  await go.click({ timeout: 5_000 });
  await expect(say).not.toHaveText(before, { timeout: 10_000 });
  await expect(cardOf(page)).toHaveCount(0);
});

test("/reserve/welcome asks nothing either, and its button is free", async ({ page }) => {
  await readOnly(page);
  await page.goto("/reserve/welcome");
  // no seat in CI: the page that says so, with its one button back to Reserve
  const go = page.locator(".rs-done a.btn");
  await expect(go).toBeVisible();
  await expect(cardOf(page)).toHaveCount(0);
  expect(await centreIsFree(go)).toBe(true);
});

test("a marketing page asks once its opening has been scrolled past", async ({ page }) => {
  await readOnly(page);
  const asked = page.waitForResponse((r) => r.url().endsWith("/api/consent") && r.ok());
  await page.goto("/program");
  await asked;
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(cardOf(page)).toHaveCount(0);
  await page.evaluate(() => window.scrollTo({ top: window.innerHeight / 2, behavior: "instant" }));
  await expect(cardOf(page)).toBeVisible();
  await expect(cardOf(page).getByRole("button", { name: "Essentials only" })).toBeVisible();
});

// The tall card lay on "or your money back" and on Buy Private 20 at a laptop's size (2026-12-23).
test.describe("on a laptop", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  /** How far the card's top edge is below the bottom of `target`. */
  const clearance = async (page: Page, target: Locator) => {
    // the strip springs in: wait until it has stopped
    await expect(cardOf(page)).toBeVisible();
    await cardOf(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const [t, c] = [await target.boundingBox(), await cardOf(page).boundingBox()];
    return c!.y - (t!.y + t!.height);
  };

  test("the program's guarantee is clear of the card", async ({ page }) => {
    await readOnly(page);
    await page.goto("/program");
    const words = page.getByText("or your money back").first();
    await expect(words).toBeVisible();
    expect(await clearance(page, words)).toBeGreaterThan(0);
  });

  test("Buy Private 20 is clear of the card", async ({ page }) => {
    await readOnly(page);
    await page.goto("/pricing");
    const buy = page.getByRole("link", { name: "Buy Private 20" }).first();
    await expect(buy).toBeVisible();
    expect(await clearance(page, buy)).toBeGreaterThan(0);
  });
});
