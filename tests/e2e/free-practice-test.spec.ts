// ============================================================
// The free practice test page: one question answered before an account, on the real quiz screen, then the
// way on to the test. CI is always signed in as the seeded admin, so sign-up passes straight through to
// the choice of test (src/app/auth/sign-up); Clerk's own form is not covered here.
// ============================================================

import { expect, test } from "@playwright/test";

test("a wrong answer is explained, Back returns to the page, and the button leads to the choice", async ({
  page,
}) => {
  await page.goto("/free-practice-test");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("free SAT practice test");
  const answers = page.locator(".ftq ol button");
  await expect(answers).toHaveCount(4);

  const quiz = page.locator("[data-quiz-shell]");
  // a tap before the page's scripts have started does nothing: tap until the quiz is there
  await expect(async () => {
    await answers.nth(0).click({ timeout: 2_000 });
    await expect(quiz).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  // the page itself is out of sight and out of reach behind it
  await expect(page.locator("main h1")).toBeHidden();

  await quiz.getByRole("button", { name: "Submit" }).click();
  await expect(quiz.getByText("Why A is wrong")).toBeVisible();
  // the calculator works the problem by itself, to the end
  await expect(quiz.getByRole("button", { name: "Watch again" })).toBeVisible({ timeout: 60_000 });

  await page.goBack();
  await expect(quiz).toHaveCount(0);
  await expect(page.locator("main h1")).toBeVisible();
  await expect(answers.nth(2)).toHaveAttribute("data-mark", "right");

  await page.getByRole("button", { name: "See the explanation again" }).click();
  await quiz.getByRole("button", { name: /Create your free account/ }).click();
  await page.waitForURL("**/onboarding/first-test");
  await expect(page.getByRole("button", { name: /The full test/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /The level check/ })).toBeVisible();
});
