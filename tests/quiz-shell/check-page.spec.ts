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
    await page.getByRole("button", { name: "Question 1 of 27" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^Question 27\b/ })
      .click();
    await expect(page.getByRole("button", { name: "Question 27 of 27" })).toBeVisible();
    const heading = page.getByRole("heading", { name: "Check your work" });
    // a press in the first moment of a question is not meant (PrimaryAction.tsx)
    await expect(async () => {
      await page.getByRole("button", { name: "Review", exact: true }).click({ timeout: 500 });
      await expect(heading).toBeVisible({ timeout: 500 });
    }).toPass();
    await expect(heading).toBeInViewport({ ratio: 1 });
    const last = page.getByRole("button", { name: /^Question 27\b/ }).last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    // pressed where it is seen: nothing (the bar at the foot) may lie over it
    await last.click({ timeout: 3000 });
    await expect(heading).toBeHidden();
  });
}
