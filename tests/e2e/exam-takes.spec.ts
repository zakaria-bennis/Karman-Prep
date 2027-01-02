import { expect, test, type Locator, type Page } from "@playwright/test";
import { asStudent, clearStudent, LOCAL_CI, rest, seedStudent } from "./support/own-student";

// The placement exam taken from its start page to its score, the way a student takes it: every module
// answered question by question (one left blank), each module submitted from its "Check your work"
// page, the break between sections ended early, and the ending reached. The exam is CI's invented
// placement exam (scripts/dev/seed-exam.ts: 147 invented questions, 98 of them in one sitting, built
// by the real exam build in the real order and mix). Until that seed, CI had no exam and the exam had no end-to-end coverage.
//
// The student is this test's own, made here, so no other test's sittings get in its way (a sitting
// can be taken once). It writes only to CI's throwaway database: it runs only when CI is set AND the
// database's host is localhost or 127.0.0.1 (e2e.yml's local stack). It takes away the student's
// sittings and account after.

test.describe.configure({ retries: 0 });

/** An invented student of this test's own (none of the shared seed accounts). */
const STUDENT = "e2e_exam_takes_student";
const FORM = 99;
/** Every press and every typed answer gives up after this, so a stuck step fails in seconds with its
 *  name instead of running out the clock (a press waits forever by default). */
const STEP = { timeout: 15_000 };
const MODULES = [
  "Section 1, Module 1: Reading and Writing",
  "Section 1, Module 2: Reading and Writing",
  "Section 2, Module 1: Math",
  "Section 2, Module 2: Math",
];

/** Whether the page still runs script: a frozen page (its main thread stuck) never answers. */
async function answering(page: Page): Promise<string> {
  const probe = page
    .evaluate(() => true)
    .then(() => "the page still answers")
    .catch(() => "the page is gone");
  const stuck = new Promise<string>((done) =>
    setTimeout(() => done("the page stopped answering: its main thread is stuck"), 3000)
  );
  return Promise.race([probe, stuck]);
}

/** A press that gives up in seconds and says whether the page stopped answering. */
async function press(page: Page, target: Locator, what: string) {
  try {
    await target.click(STEP);
  } catch (e) {
    throw new Error(`${what} did not take the press; ${await answering(page)}`, { cause: e });
  }
}

/** Answers one module of `size` question by question (the first choice, or 1 typed), leaving `blank`
 *  (a position) unanswered, then submits it from its check page. Returns how many it answered. */
async function takeModule(page: Page, title: string, size: number, blank: number | null) {
  await expect(page.getByText(title).first()).toBeVisible({ timeout: 60_000 });
  let answered = 0;
  for (let n = 0; n < size; n++) {
    await test.step(`${title}: question ${n + 1} of ${size}`, async () => {
      await expect(page.getByText(`Question ${n + 1} of ${size}`).first()).toBeVisible({
        timeout: 30_000,
      });
      const choices = page.getByRole("radiogroup", { name: "Answer choices" });
      const typed = page.locator("#quiz-numeric-answer");
      // the question that is leaving stays on screen for a moment beside the new one: wait until
      // only one answer area is left, so an answer never lands on the question that is leaving
      await expect(choices.or(typed)).toHaveCount(1, { timeout: 30_000 });
      await expect(choices.or(typed)).toBeVisible({ timeout: 30_000 });
      // looked at, as a person does: Next in the first 0.4 s of a question is a double tap, and is dropped on
      // purpose so that none is skipped unseen (PrimaryAction.tsx)
      await page.waitForTimeout(500);
      if (n !== blank) {
        if (await choices.isVisible())
          await press(page, choices.getByRole("radio").first(), `question ${n + 1}'s first answer`);
        else await typed.fill("1", STEP);
        answered++;
      }
      await press(
        page,
        page.getByRole("button", { name: n + 1 < size ? /^Next$/ : /^Review$/ }),
        `Next after question ${n + 1}`
      );
    });
  }
  await test.step(`${title}: submitted from its check page`, async () => {
    await expect(page.getByRole("heading", { name: "Check your work" })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /^Submit module/ }).click(STEP);
  });
  return answered;
}

test.describe("the placement exam, start to score", () => {
  test.beforeAll(async () => {
    test.skip(!LOCAL_CI, "writes rows: CI's throwaway local database only");
    await seedStudent(STUDENT);
  });
  test.afterAll(async () => {
    if (LOCAL_CI) await clearStudent(STUDENT);
  });

  test("every module is answered and submitted, the break ends early, the score shows", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await asStudent(page, STUDENT);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/learn/exam/${FORM}`);
    // the start page lists the four modules (a form that cannot be read sends the student away)
    await expect(page).toHaveURL(new RegExp(`/learn/exam/${FORM}`), { timeout: 60_000 });
    for (const name of [
      "Reading and Writing, Module 1",
      "Reading and Writing, Module 2",
      "Math, Module 1",
      "Math, Module 2",
    ])
      await expect(page.getByText(name).first()).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: /^Continue/ }).click(STEP);
    await page.getByRole("button", { name: /^Start/ }).click(STEP);

    // Reading and Writing: 27 a module, one left blank in the first
    expect(await takeModule(page, MODULES[0], 27, 3)).toBe(26);
    expect(await takeModule(page, MODULES[1], 27, null)).toBe(27);

    // the break, ended early
    await test.step("the break, ended early", async () => {
      await expect(page.getByRole("heading", { name: "Break" })).toBeVisible({ timeout: 60_000 });
      await page.getByRole("button", { name: /^Start Math now/ }).click(STEP);
    });

    // Math: 22 a module
    expect(await takeModule(page, MODULES[2], 22, null)).toBe(22);
    expect(await takeModule(page, MODULES[3], 22, null)).toBe(22);

    // the ending: the exam's name and a score
    await expect(page.getByRole("heading", { name: "Placement exam" })).toBeVisible({
      timeout: 90_000,
    });
    await expect(page.getByLabel(/^Your score: \d+/)).toBeVisible({ timeout: 30_000 });

    // what was saved: one finished sitting with 97 answers, the blank kept blank
    const sittings = (await (
      await rest(`exam_sittings?student_id=eq.${STUDENT}&select=id,completed_at`, {
        method: "GET",
      })
    ).json()) as { id: string; completed_at: string | null }[];
    expect(sittings).toHaveLength(1);
    expect(sittings[0].completed_at).not.toBeNull();
    const responses = (await (
      await rest(`exam_responses?sitting_id=eq.${sittings[0].id}&select=answer`, {
        method: "GET",
      })
    ).json()) as { answer: string | null }[];
    expect(responses.filter((r) => r.answer !== null)).toHaveLength(97);
  });
});
