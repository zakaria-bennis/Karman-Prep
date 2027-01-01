import { expect, test, type Page } from "@playwright/test";
import { asStudent, LOCAL_CI, rest, seedStudent } from "./support/own-student";

// The main ways to practice, from the page they start on to their ending, on a laptop, an iPad and a phone:
// the Daily 10 and a skill set with a reload in the middle, and a time trial handed in with blanks. What the
// database holds afterwards is what was answered on the screen, and the verdicts shown are the ones it holds.

const SCREENS = [
  { name: "laptop", width: 1440, height: 900, touch: false },
  { name: "ipad", width: 820, height: 1180, touch: true },
  { name: "phone", width: 390, height: 844, touch: true },
];

type Row = { student_answer: string | null; is_correct: boolean };
/** The answers of the student's one run, in the order they were given. */
async function rowsOf(student: string): Promise<Row[]> {
  const [run] = await (
    await rest(`quiz_runs?student_id=eq.${student}&select=id&order=started_at.desc&limit=1`, {
      method: "GET",
    })
  ).json();
  if (!run) return [];
  return (
    await rest(
      `quiz_run_responses?run_id=eq.${run.id}&select=student_answer,is_correct&order=ordinal`,
      { method: "GET" }
    )
  ).json();
}
const answersOf = async (student: string) =>
  (await rowsOf(student)).filter((row) => row.student_answer).length;

const press = (page: Page, name: string | RegExp) =>
  page
    .getByRole("button", typeof name === "string" ? { name, exact: true } : { name })
    .first()
    .click();
/** The button that says which question is open; on a phone, its dot. */
const place = (page: Page, n: number) =>
  page
    .getByRole("button", { name: new RegExp(`^Question ${n} of \\d+`) })
    .or(page.locator(`[aria-current="step"][aria-label^="Go to question ${n}"]`))
    .first();

/** Gives the open question an answer: the nth choice, or a number in the box. */
async function give(page: Page, n: number) {
  const choices = page.getByRole("radiogroup", { name: "Answer choices" });
  const box = page.locator("#quiz-numeric-answer");
  await expect(choices.or(box).first()).toBeVisible();
  if (await box.isVisible()) return box.fill("7");
  const choice = choices.getByRole("radio").nth(n % 4);
  await choice.click();
  await expect(choice).toHaveAttribute("aria-checked", "true");
}

/** Answers every question of a set graded as it goes. Halfway the page is loaded again. */
async function answerAll(page: Page, student: string, many: number) {
  for (let n = 1; n <= many; n++) {
    await expect(place(page, n)).toBeVisible();
    await give(page, n);
    await press(page, "Submit");
    await expect.poll(() => answersOf(student)).toBe(n);
    const on = page.getByRole("button", { name: /^(Next|Finish)$/ });
    await expect(on).toBeVisible();
    if (n === Math.ceil(many / 2)) {
      await page.reload();
      await expect(place(page, n)).toBeVisible({ timeout: 60_000 });
      await expect(on).toBeVisible();
    }
    // the last one's verdicts, before the ending takes the questions away
    if (n === many) {
      const held = (await rowsOf(student)).map((row) => (row.is_correct ? "correct" : "wrong"));
      const dots = (await page.getByRole("group", { name: "Questions" }).count()) > 0;
      if (!dots) await place(page, n).click();
      for (const [i, verdict] of held.entries()) {
        const name = dots
          ? `Go to question ${i + 1}, ${verdict}`
          : `Question ${i + 1}, answered, ${verdict}`;
        await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
      }
      if (!dots) await page.keyboard.press("Escape");
    }
    await on.click();
  }
  await expect(page.locator("[data-quiz-shell]")).toHaveCount(0);
}

test.describe("practice, from start to end", () => {
  test.skip(!LOCAL_CI, "writes rows: CI's throwaway local database only");

  for (const screen of SCREENS) {
    test.describe(screen.name, () => {
      test.use({
        viewport: { width: screen.width, height: screen.height },
        hasTouch: screen.touch,
        contextOptions: { reducedMotion: "reduce" },
      });
      const played = (name: string, play: (page: Page, student: string) => Promise<void>) =>
        test(name, async ({ page }) => {
          test.setTimeout(180_000);
          // a new one every time: the Daily 10 is done once a day
          const student = `e2e_practice_${screen.name}_${Date.now().toString(36)}`;
          await seedStudent(student);
          await asStudent(page, student);
          await page.addLocatorHandler(
            page.getByRole("dialog", { name: "Today's challenge question" }),
            (d) => d.getByRole("button", { name: "Later" }).click()
          );
          await play(page, student);
        });
      const openMath = async (page: Page) => {
        await page.goto("/dashboard/student?page=library");
        await page
          .locator("[data-ready]")
          .getByRole("button", { name: "Full library, Math" })
          .click();
        await press(page, /^Algebra,/);
      };

      played("the Daily 10", async (page, student) => {
        await page.goto("/dashboard/student");
        await press(page, "Start the Daily 10");
        await press(page, "Start Daily 10");
        await answerAll(page, student, 10);
      });

      played("a skill set", async (page, student) => {
        await openMath(page);
        // on a phone the skills of a group are folded away until it is pressed
        const skill = page.getByRole("button", { name: "Start Linear equations in one variable" });
        await expect(skill).toBeVisible();
        const group = page.getByRole("button", { name: /^Linear equations, \d+ skills/ });
        if (await group.isVisible()) await group.click();
        await skill.click();
        const start = page.getByRole("button", { name: "Start skill set" });
        await start.last().click();
        await expect(place(page, 1)).toBeVisible();
        const many = Number((await place(page, 1).innerText()).match(/of (\d+)/)?.[1]);
        await answerAll(page, student, many);
      });

      played("a time trial handed in with blanks", async (page, student) => {
        await openMath(page);
        await press(page, "Time trial");
        await press(page, "Start time trial");
        const on = page.getByRole("button", { name: /^(Next|Review)$/ });
        for (let n = 1; n <= 3; n++) {
          await expect(place(page, n)).toBeVisible();
          await give(page, n);
          await on.click();
        }
        await place(page, 4).click();
        await page
          .getByRole("dialog")
          .getByRole("button", { name: /^Question \d+,/ })
          .last()
          .click();
        await on.click();
        await expect(page.getByRole("heading", { name: "Check your work" })).toBeVisible();
        await press(page, /^Submit round/);
        await expect(page.locator("[data-quiz-shell]")).toHaveCount(0, { timeout: 30_000 });
        expect(await answersOf(student)).toBe(3);
      });
    });
  }
});
