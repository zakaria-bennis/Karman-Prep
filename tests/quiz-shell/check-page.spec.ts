import { expect, test } from "@playwright/test";

// "Check your work" on a screen it is taller than: every square, the last ones too, can be scrolled to and pressed.

const SCREENS = [
  { name: "phone on its side", width: 844, height: 390 },
  { name: "narrow phone", width: 320, height: 480 },
  { name: "low laptop", width: 1280, height: 420 },
];

for (const { name, width, height } of SCREENS) {
  test(`every square of Check your work can be reached (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?set=end&length=27&world=0");
    for (let at = 1; at < 27; at++) {
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await expect(page.getByRole("button", { name: `Question ${at + 1} of 27` })).toBeVisible();
    }
    await page.getByRole("button", { name: "Review", exact: true }).click();
    const heading = page.getByRole("heading", { name: "Check your work" });
    await expect(heading).toBeInViewport({ ratio: 1 });
    const last = page.getByRole("button", { name: /^Question 27\b/ }).last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    // pressed where it is seen: nothing (the bar at the foot) may lie over it
    await last.click({ timeout: 3000 });
    await expect(heading).toBeHidden();
  });
}
