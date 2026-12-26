// ============================================================
// The public site on a phone-sized touch screen (390 x 844), from the website sweep of 2026-12-09.
// Chromium's touch emulation, not Safari: it catches layout and menu faults, not Safari's bar, the
// keyboard or momentum scrolling, which still need a real iPhone. Runs against CI's own seeded
// Supabase stack (e2e.yml), never the live database. Nothing is submitted.
// ============================================================

import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
test.skip(({ browserName }) => browserName === "firefox", "Firefox has no mobile emulation");

const PAGES = [
  "/",
  "/program",
  "/pricing",
  "/free-practice-test",
  "/sat-scores-for-colleges",
  "/sat-prep",
  "/sat-prep/kenya",
  "/sat-prep/pakistan/us-universities",
  "/sat-prep/algeria/us-universities",
  "/call",
  "/reserve",
  "/faq",
  "/private-tutoring",
  "/schools",
];

for (const path of PAGES) {
  test(`${path} fits a 390 phone: no sideways scroll, no input Safari would zoom into`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.locator("body")).toBeVisible();
    // the page settles (fonts, the painted world) before it is measured
    await page.waitForLoadState("load");
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(sideways, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
    // Safari on iPhone zooms the page into any field under 16px and does not zoom back out
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("input, select, textarea")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const type = el.getAttribute("type");
          return (
            r.width > 0 &&
            r.height > 0 &&
            type !== "hidden" &&
            type !== "checkbox" &&
            type !== "radio"
          );
        })
        .map((el) => ({
          name: el.getAttribute("name") ?? el.tagName,
          px: parseFloat(getComputedStyle(el).fontSize),
        }))
        .filter((f) => f.px < 16)
    );
    expect(small, `${path} has fields under 16px`).toEqual([]);
  });
}

test("the phone menu opens from its button and closes with Escape or a tap outside", async ({
  page,
}) => {
  await page.goto("/");
  const button = page.locator(".hd .menu");
  const sheet = page.locator("#menu");
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "false");

  await button.tap();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(sheet).toBeHidden();
  // Escape hands focus back to the button that opened it
  await expect(button).toBeFocused();

  await button.tap();
  await expect(sheet).toBeVisible();
  // a tap on the page outside the menu (the left margin beside the headline, not a link) closes it
  await page.touchscreen.tap(8, 620);
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(sheet).toBeHidden();
});
