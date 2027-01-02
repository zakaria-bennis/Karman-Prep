import { expect, test, type Locator, type Page } from "@playwright/test";

// What a student opens over a page is one step: Back closes it and stays on the page. What a press shows is on the
// screen, not behind the bottom bar. And after a quiz the page under it shows the new numbers without a refresh.
// Each check failed in the portal the second round of blind testers walked (January 1, 2027).
//
// The student is this test's own, with a few days of answers to the seed's invented questions (scripts/seed-dev.mjs).
// It writes only to CI's throwaway database: it runs only when CI is set AND that database is on this machine.
const DB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const LOCAL_CI =
  !!process.env.CI && !!KEY && /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(`${DB}/`);
const FIXTURES = [1, 2, 3, 4].map((n) => `0de00000-0000-4000-8000-${String(n).padStart(12, "0")}`);
const DAY = 86_400_000;
/** One of them as a set keeps it: the words the Mistake Log shows again. Invented, like the rest. */
const asKept = (id: string, n: number) => ({
  binding: { questionId: id, catalogSkillId: "ma-skill-linear-equations-in-one-variable" },
  student: {
    id,
    question_text: `DEV FIXTURE ${n + 1}: which letter comes second?`,
    question_type: "math_computation",
    answer_format: "multiple_choice",
    answer_choices: ["A", "B", "C", "D"].map((letter) => ({
      letter,
      choice_text: `Letter ${letter}`,
    })),
    subject: "math",
    topic_cluster: "Linear equations (one variable)",
    difficulty: "foundational",
    difficulty_level: 1,
    display_order: n + 1,
  },
  answer: { answerFormat: "multiple_choice", correctAnswer: "B", numericTolerance: null },
  review: { explanation_text: "Dev fixture explanation. Not a real SAT question." },
});

async function write(table: string, body: unknown) {
  const res = await fetch(`${DB}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      apikey: KEY!,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
  return (await res.json()) as { id: string }[];
}

/** A student of a month, with a set of four on each of the last three days, some wrong. */
async function aStudent() {
  const who = `e2e_steps_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const monthAgo = new Date(Date.now() - 30 * DAY).toISOString();
  const [user] = await write("users", {
    clerk_id: who,
    email: `${who}@karman.local`,
    first_name: "Step",
    last_name: "Walker",
    role: "student",
    onboarding_completed_at: monthAgo,
    goal_sat_score: 1450,
  });
  await write("student_settings", { user_id: user.id, welcomed_at: monthAgo });
  for (const ago of [3, 2, 1]) {
    const at = Date.now() - ago * DAY;
    const time = (min: number) => new Date(at + min * 60_000).toISOString();
    const [run] = await write("quiz_runs", {
      student_id: who,
      kind: "practice-set",
      run_key: `${who}-${ago}`,
      form: {},
      snapshots: FIXTURES.map(asKept),
      started_at: time(0),
      completed_at: time(5),
    });
    await write(
      "quiz_run_responses",
      FIXTURES.map((question_id, ordinal) => ({
        run_id: run.id,
        ordinal,
        section_key: "math",
        question_id,
        skill_id: "m-solving-linear-equations",
        difficulty: 1,
        student_answer: "C",
        is_correct: ordinal % 2 === 0,
        response_time_seconds: 60,
        answered_at: time(ordinal + 1),
      }))
    );
  }
  return who;
}

test.skip(!LOCAL_CI, "writes to CI's own database only");

for (const [name, width, height, touch] of [
  ["computer", 1440, 900, false],
  ["iPad", 820, 1180, true],
  ["phone", 390, 844, true],
] as const)
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    let who = "";
    test.beforeEach(async ({ page }) => {
      who = await aStudent();
      await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
        route.continue({ headers: { ...route.request().headers(), "x-dev-as": who } })
      );
      await page.addInitScript(() => localStorage.setItem("kp:tour-done", "1"));
      await page.addLocatorHandler(
        page.getByRole("dialog", { name: "Today's challenge question" }),
        (d) => d.getByRole("button", { name: "Later" }).click()
      );
    });
    const open = (page: Page, at: string) => page.goto(`/dashboard/student?page=${at}`);

    test("Back closes an opened mistake and stays in the Mistake Log", async ({ page }) => {
      await open(page, "mistakes");
      const list = page.locator("main li button:not([aria-label^='Preview'])");
      await list.first().click();
      // beside the log on a computer, in its place on a phone and an iPad
      const opened = page.locator("main li[aria-current='true']");
      if (width > 1000) await expect(opened).toHaveCount(1);
      else await expect(list).toHaveCount(0);
      await page.goBack();
      await expect(opened).toHaveCount(0);
      await expect(list.first()).toBeVisible();
      await expect(page).toHaveURL(/page=mistakes/);
    });

    test("the tour takes the keyboard as it opens, and its window has a name", async ({ page }) => {
      await page.addInitScript(() => localStorage.removeItem("kp:tour-done"));
      await open(page, "progress");
      const tour = page.getByRole("dialog");
      await expect(tour).toBeFocused();
      await expect(tour).toHaveAccessibleName(/\S/);
    });

    test("Back closes a lesson and stays on the skill", async ({ page }) => {
      await open(page, "library&skill=m-linear-functions");
      await page.getByRole("button", { name: /Inside the/ }).click();
      const lesson = page.getByRole("dialog");
      await expect(lesson).toBeVisible();
      await page.goBack();
      await expect(lesson).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Linear functions" }).first()).toBeVisible();
    });

    test("the strategy quiz at a lesson's end opens", async ({ page }) => {
      await open(page, "library&skill=rw-inferring-from-findings");
      await page.getByRole("button", { name: "On your own" }).click();
      const lesson = page.getByRole("dialog");
      const live = lesson.locator("button:not([inert]):enabled");
      const over = lesson.getByRole("link", { name: "Strategy quiz" });
      const asked = lesson.getByRole("list", { name: "Answer choices" });
      await expect(async () => {
        // each question is a step of its own: an answer, then on
        if (await asked.isVisible()) {
          const words = (await lesson.getByRole("main").textContent()) ?? "";
          await live.filter({ hasText: /^A/ }).first().click({ timeout: 2000 });
          await live.filter({ hasText: /^(Next|Finish)$/ }).click({ timeout: 2000 });
          await expect(lesson.getByRole("main")).not.toHaveText(words, { timeout: 2000 });
        }
        await expect(over).toBeVisible({ timeout: 500 });
      }).toPass({ timeout: 40_000, intervals: [100] });
      await over.click();
      // closing the lesson used to take the way to the quiz back with it, and the skill's page stood there again
      await expect(page).toHaveURL(/\/learn\/strategy\//);
      await expect(page.getByText("You did it")).toHaveCount(0);
    });

    test("a picked day's work is on the screen, above the bottom bar", async ({ page }) => {
      await open(page, "progress");
      if (width < 1000) await page.getByText("Calendar", { exact: true }).first().click();
      // on the first of a month the days of practice are in the month before
      const day = page.getByRole("button", { name: /, 4 questions/ }).last();
      const before = page.getByRole("button", { name: "Month before" });
      await expect(before).toBeVisible();
      if (!(await day.isVisible())) await before.click();
      await day.click();
      const said = page.getByText("invested", { exact: true }).last();
      await expect(said).toBeInViewport();
      await expect
        .poll(() =>
          said.evaluate((el) => {
            const at = el.getBoundingClientRect();
            const top = document.elementFromPoint(at.x + at.width / 2, at.y + at.height / 2);
            return !!top && (el.contains(top) || top.contains(el));
          })
        )
        .toBe(true);
    });

    test("a mistake set is handed in whole: with questions empty it says how many, and goes on", async ({
      page,
    }) => {
      // one of its four is answered, so the log offers to go on with it
      const [run] = await write("quiz_runs", {
        student_id: who,
        kind: "practice-set",
        scope: "review:log",
        run_key: `${who}-review`,
        form: {
          title: "Mistake set",
          grading: "end",
          play: { mode: "review", practiceSet: false },
          sections: [
            {
              key: "main",
              title: "Mistake set",
              subject: "math",
              seconds: null,
              questionIds: FIXTURES,
            },
          ],
        },
        snapshots: FIXTURES.map(asKept),
        started_at: new Date().toISOString(),
      });
      await write("quiz_run_picks", {
        run_id: run.id,
        question_id: FIXTURES[0],
        answer: "B",
        answered_at: new Date().toISOString(),
      });
      await open(page, "mistakes");
      await page
        .getByRole("button", { name: /^Keep going/ })
        .first()
        .click();
      const submit = page.getByRole("button", { name: "Submit set" });
      const on = page.getByRole("button", { name: /^(Next|Review)$/ });
      // to "Check your work", with three still empty
      await expect(on).toBeVisible();
      while (!(await submit.isVisible())) await on.or(submit).click();
      // Next became Submit set under the finger: a press in the same half second is a second tap, and is not heard
      // (secondTap.ts), so it is pressed until it answers
      const handIn = (answer: Locator) =>
        expect(async () => {
          // a short wait: handed in, the button goes, and a press still waiting for it would outlast the test
          if (await submit.isVisible()) await submit.click({ timeout: 2000 });
          await expect(answer).toBeVisible({ timeout: 1000 });
        }).toPass();
      const left = page.getByText("3 questions are left. Answer them all to hand this in.");
      await handIn(left);
      await expect(left).toBeInViewport({ ratio: 1 });
      for (const n of [2, 3, 4]) {
        await page.getByRole("button", { name: `Question ${n}, unanswered` }).click();
        // on this question, not on the last one, which is still leaving: its B is pressed already
        const frame = page.locator("[data-quiz-frame]:not([data-exiting])");
        await expect(frame.getByLabel(`Question ${n}`, { exact: true }).first()).toBeVisible();
        // the answer can lie right under the number just pressed: as above
        const b = frame.getByRole("radio", { name: /Letter B/ });
        await expect(async () => {
          if (!(await b.isChecked())) await b.click();
          await expect(b).toBeChecked({ timeout: 1000 });
        }).toPass();
        while (!(await submit.isVisible())) await on.or(submit).click();
      }
      await handIn(page.getByRole("heading", { name: "All 4 fixed" }));
    });

    test("a link pressed right as a window closes is followed: the portal never pulls the student back", async ({
      page,
    }) => {
      await open(page, "progress");
      await page
        .getByRole("button", { name: /Upgrade|free trial/i })
        .first()
        .click();
      const shut = page.getByRole("dialog").getByRole("button", { name: "Not now" });
      await expect(shut).toBeVisible();
      // the next page takes its time, as on a phone: a move still on its way is what was dropped
      await page.route(/\/learn\/strategy\/.*_rsc=/, async (route) => {
        await new Promise((r) => setTimeout(r, 1500));
        await route.continue({ headers: { ...route.request().headers(), "x-dev-as": who } });
      });
      // both within the same moment, as no finger on a test machine can
      await shut.evaluate((el: HTMLElement) => {
        el.click();
        setTimeout(() => {
          const { router } = (window as unknown as { next: { router: { push(to: string): void } } })
            .next;
          router.push("/learn/strategy/m-linear-functions");
        });
      });
      await expect(page).toHaveURL(/\/learn\/strategy\/m-linear-functions/);
      await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(/page=progress/);
    });

    test("a name that is too long is said, not cut", async ({ page }) => {
      await open(page, "account");
      const first = page.getByLabel("First name");
      // the page names its tab once it is awake: a field filled before that is heard by nobody
      // (a computer shows the account with its first part open, a phone and an iPad the list)
      await expect(page).toHaveTitle(/^(Account|Profile) \| Karman$/);
      if (touch) {
        await page.getByRole("button", { name: "Profile", exact: true }).click();
        await expect(first).toBeVisible();
      }
      const long = "Maximiliana".repeat(7);
      await first.fill(long);
      await first.press("Tab");
      await expect(page.getByText(/Your first name is too long/)).toBeVisible();
      await expect(first).toHaveValue(long);
    });

    test("Back closes the offer and stays on the page under it", async ({ page }) => {
      await open(page, "library");
      await open(page, "progress");
      await page
        .getByRole("button", { name: /Upgrade|free trial/i })
        .first()
        .click();
      const offer = page.getByRole("dialog");
      await expect(offer).toBeVisible();
      // the way out is on the screen, too
      await expect(offer.getByRole("button", { name: "Not now" })).toBeInViewport({ ratio: 1 });
      await page.goBack();
      await expect(offer).toHaveCount(0);
      await expect(page).toHaveURL(/page=progress/);
    });

    test("a test date that did not save says so on the screen, beside the list", async ({
      page,
    }) => {
      await open(page, "account&folder=sat");
      const day = page.getByRole("checkbox", { name: /20\d\d/ }).first();
      await expect(day).toBeEnabled();
      await page.route("**/dashboard/student**", (route) =>
        route.request().method() === "POST" ? route.abort() : route.fallback()
      );
      await day.click();
      await expect(page.getByText(/That didn.t work/).first()).toBeInViewport({ ratio: 1 });
      await expect(day).not.toBeChecked();
    });

    if (name === "phone") {
      test("Back closes a mistake's Preview, and turns More back", async ({ page }) => {
        await open(page, "library");
        await open(page, "mistakes");
        await page
          .getByRole("button", { name: /^Preview,/ })
          .first()
          .tap();
        const preview = page.getByRole("group", { name: /^Preview of/ });
        await expect(preview).toBeVisible();
        await page.goBack();
        await expect(preview).toHaveCount(0);
        await expect(page).toHaveURL(/page=mistakes/);

        const nav = page.getByRole("navigation", { name: "Portal" });
        const more = nav.getByRole("button", { name: "More" });
        await more.tap();
        await expect(more).toHaveAttribute("aria-expanded", "true");
        await page.goBack();
        await expect(more).toHaveAttribute("aria-expanded", "false");
        await expect(page).toHaveURL(/page=mistakes/);
        // a page behind More is one step: Back comes to the page it was opened from, with its own picture lit
        await more.tap();
        await nav.getByRole("button", { name: "Rewards" }).tap();
        await expect(page).toHaveURL(/page=rewards/);
        await page.goBack();
        await expect(page).toHaveURL(/page=mistakes/);
        await expect(more).toHaveAttribute("aria-expanded", "false");
        await page.goBack();
        await expect(page).toHaveURL(/page=library/);
      });

      test("on the smallest phone a lesson's answers can be read and pressed", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 568 });
        await open(page, "library&skill=rw-inferring-from-findings");
        await page.getByRole("button", { name: /Add the facts up/ }).click();
        const lesson = page.getByRole("dialog");
        await lesson.getByRole("button", { name: /heavy rain/ }).click();
        await lesson.getByRole("button", { name: "Next" }).click();
        const answer = lesson.getByRole("button", { name: /It follows/ });
        await expect(answer).toBeInViewport({ ratio: 1 });
        await expect
          .poll(() =>
            answer.evaluate((el) => {
              const at = el.getBoundingClientRect();
              const low = document.elementFromPoint(at.x + at.width / 2, at.bottom - 6);
              return !!low && el.contains(low);
            })
          )
          .toBe(true);
      });
    }
  });
