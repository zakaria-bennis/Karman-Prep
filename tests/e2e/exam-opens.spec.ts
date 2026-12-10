import { expect, test } from "@playwright/test";

// The placement exam opens on CI's seeded stack (scripts/dev/seed-exam.ts: 147 invented questions,
// every module whole). Read only: the start page is shown, nothing is started or saved. Until this
// seed, CI had no exam form and the exam had no end-to-end coverage at all.

test("the placement exam shows its start page with every module", async ({ page }) => {
  test.skip(!process.env.CI, "the seeded exam exists only on CI's local stack");
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-dev-as": "dev_seed_student_mid" },
    })
  );
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  // reads only
  await page.route("**/*", (r) =>
    ["GET", "HEAD"].includes(r.request().method()) ||
    r.request().headers()["next-action"] === undefined
      ? r.fallback()
      : r.abort()
  );
  await page.goto("/learn/exam/99");
  // a form that could not be read sends the student back to the tests list
  await expect(page).toHaveURL(/\/learn\/exam\/99/, { timeout: 60_000 });
  for (const title of [
    "Reading and Writing, Module 1",
    "Reading and Writing, Module 2",
    "Math, Module 1",
    "Math, Module 2",
  ])
    await expect(page.getByText(title).first()).toBeVisible({ timeout: 60_000 });
});
