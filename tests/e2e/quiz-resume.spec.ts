import { expect, test } from "@playwright/test";

// A quiz survives a reload (founder's recording, 2026-12-08: Safari killed the tab after a pinch and
// reloaded it onto the Library, and the quiz was gone). Start a skill set, pick an answer, reload: the
// same question is back on screen with the same answer picked, and no start page in between.
//
// It writes a real run for the seeded student, so it runs only on purpose, against a local server on
// the local database:
//   E2E_QUIZ_RESUME=1 E2E_BASE_URL=http://127.0.0.1:3000 npx playwright test quiz-resume --project=e2e
test.skip(process.env.E2E_QUIZ_RESUME !== "1", "writes a run: set E2E_QUIZ_RESUME=1 to run it");

test("a reload reopens the skill set on its question, with the picked answer", async ({ page }) => {
  await page.goto("/dev/as?who=dev_seed_student_pro&to=/dashboard/student?page=library");
  // the seeded student has not given a score report: the ask covers the page until "Later"
  const later = page.getByRole("button", { name: "Later" });
  if (await later.isVisible({ timeout: 5_000 }).catch(() => false)) await later.click();
  await page
    .getByRole("button", { name: /^Reading and Writing/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: /Standard English Conventions/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: /Linking clauses/ })
    .first()
    .click();
  await page.getByRole("button", { name: /Start skill set/ }).click();

  const choices = page.getByRole("radiogroup", { name: "Answer choices" });
  await expect(choices).toBeVisible();
  const firstChoice = await choices.getByRole("radio").first().textContent();
  const second = choices.getByRole("radio").nth(1);
  await second.click();
  await expect(second).toHaveAttribute("aria-checked", "true");
  const picked = await second.textContent();

  await page.reload();

  const back = page.getByRole("radiogroup", { name: "Answer choices" });
  await expect(back).toBeVisible();
  await expect(page.getByRole("button", { name: /Start skill set/ })).toHaveCount(0);
  await expect(back.getByRole("radio").first()).toHaveText(firstChoice ?? "");
  await expect(back.getByRole("radio").nth(1)).toHaveText(picked ?? "");
  await expect(back.getByRole("radio").nth(1)).toHaveAttribute("aria-checked", "true");

  // Exit lets it go: a second reload stays on the Library
  await page.getByRole("button", { name: "Exit" }).click();
  await expect(back).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("radiogroup", { name: "Answer choices" })).toHaveCount(0);
});
