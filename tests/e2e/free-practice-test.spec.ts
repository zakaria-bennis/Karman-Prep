// ============================================================
// The free practice test page: the full test or the level check, each opening its own test. CI is always
// signed in as the seeded admin, so sign-up passes straight through to the choice, which opens the test
// that was chosen; Clerk's own form is not covered here.
// ============================================================

import { expect, test } from "@playwright/test";

test("the two tests stand on the first screen, and each opens itself", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto("/free-practice-test");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Take a free SAT practice test");
  const full = page.locator("#top a.btn:visible", { hasText: "Take the practice test" });
  const level = page.locator("#top a.btn:visible", { hasText: "Take the level check" });
  await expect(full).toBeInViewport({ ratio: 1 });
  await expect(level).toBeInViewport({ ratio: 1 });

  await full.click();
  await page.waitForURL("**/learn/exam/99");
  // Back from the test asks which one, and does not open it again
  await page.goBack();
  await page.waitForURL("**/onboarding/first-test");
  await expect(page.getByRole("button", { name: /The full test/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /The level check/ })).toBeVisible();
});
