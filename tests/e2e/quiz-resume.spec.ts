import { expect, test, type Page } from "@playwright/test";

// A quiz survives a reload (founder's recording, 2026-12-08: Safari reloaded the tab after a pinch
// and dropped him on the Library, the quiz gone). Start a Math Endless run, pick an answer, reload:
// the same question is back with the same answer picked, and no start page in between. Then Exit,
// reload: once the portal has really looked for something to reopen, nothing is open.
//
// Runs under `npm run test:e2e` in CI, against the fresh local database the e2e workflow seeds
// (scripts/seed-dev.mjs and its Math bank, scripts/dev/seed-practice-math.ts), as the seeded Pro
// student, signed in by the development header the calculator smoke test uses.

/** The quiz on screen: its question text, and the answer picked (a choice's text, or the typed box). */
const stem = (page: Page) => page.locator("[data-quiz-shell] [data-ink-block='stem']").first();
const choices = (page: Page) => page.getByRole("radiogroup", { name: "Answer choices" });
const typed = (page: Page) => page.locator("#quiz-numeric-answer");

/** The question's own words, without the controls that mount inside it later: the calculator's
 *  Transfer to Calculator chip arrives with its lazy classifier, sometimes after the text was first
 *  read (run 48247245284), and its label is not part of the question. */
const stemWords = (page: Page) =>
  stem(page).evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[data-transfer-control]").forEach((c) => c.remove());
    return (copy.textContent ?? "").trim();
  });

/** True once the tab's own storage holds a picked answer for the quiz on screen: the shell writes
 *  each question's working state there (lib/quiz/workspace.ts), and a reload reads it back. */
const pickSaved = (page: Page) =>
  page.evaluate(() =>
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith("karman-quiz-ws:"))
      .some((k) => {
        const kept = JSON.parse(sessionStorage.getItem(k) ?? "{}") as Record<
          string,
          { answer?: string | null }
        >;
        return Object.values(kept).some((w) => w?.answer != null);
      })
  );

async function signIn(page: Page) {
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-dev-as": "dev_seed_student_mid" },
    })
  );
  // whatever opens over the portal first is answered the way a student would
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  await page.addLocatorHandler(
    page.getByRole("dialog", { name: "Today's challenge question" }),
    (d) => d.getByRole("button", { name: "Later" }).click()
  );
}

test("a reload reopens the quiz on its question with the picked answer; after Exit nothing reopens", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/student?page=library");
  // a tap before React takes the Library over is lost (run 48227086722): wait for the hero's mark
  await page.locator("[data-ready]").getByRole("button", { name: /^Math/ }).first().click();
  await page.getByRole("button", { name: "All practice" }).click();
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await page
    .getByRole("button", { name: /^Endless/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: /^Start endless/ })
    .first()
    .click();
  await expect(stem(page)).toBeVisible({ timeout: 60_000 });
  const question = await stemWords(page);
  expect(question.length).toBeGreaterThan(0);

  // pick an answer, whichever kind the first question is
  const multipleChoice = await choices(page)
    .isVisible()
    .catch(() => false);
  let picked = "";
  if (multipleChoice) {
    const second = choices(page).getByRole("radio").nth(1);
    await second.click();
    await expect(second).toHaveAttribute("aria-checked", "true");
    picked = (await second.textContent()) ?? "";
  } else {
    await typed(page).fill("7");
    picked = "7";
  }
  // the pick is kept for the tab as it is made: reload only once it is really there
  await expect.poll(() => pickSaved(page), { timeout: 10_000 }).toBe(true);

  await page.reload();

  // the same question, reopened by the portal itself (no Start pressed), with the same pick
  await expect(page.locator("html")).toHaveAttribute("data-resume-looked", "reopening", {
    timeout: 60_000,
  });
  await expect(stem(page)).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => stemWords(page), { timeout: 60_000 }).toBe(question);
  if (multipleChoice) {
    const again = choices(page).getByRole("radio").nth(1);
    await expect(again).toHaveText(picked);
    await expect(again).toHaveAttribute("aria-checked", "true");
  } else {
    await expect(typed(page)).toHaveValue(picked);
  }

  // Exit lets it go: after the next reload the portal looks, finds nothing, and opens nothing
  await page.getByRole("button", { name: "Exit" }).click();
  await expect(page.locator("[data-quiz-shell]")).toHaveCount(0);
  await page.reload();
  // "none" is written only once the portal has looked for something to reopen and found nothing,
  // so this cannot pass before the look has happened
  await expect(page.locator("html")).toHaveAttribute("data-resume-looked", "none", {
    timeout: 60_000,
  });
  await expect(page.locator("[data-ready]").first()).toBeVisible();
  await expect(page.locator("[data-quiz-shell]")).toHaveCount(0);
});
