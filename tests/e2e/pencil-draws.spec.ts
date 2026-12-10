import { expect, test, type Page } from "@playwright/test";
import { answering, keepEvidence, releaseWatch, step, watchPage } from "./support/stuck-page";

// The founder, 2026-12-09, after a full exam on the live site in Chrome on a MacBook: "even the
// pencil would not draw". Nothing in the ink layer's code shows a way for a mouse to stop drawing
// while the pencil is on, so this spec draws after each thing he may have done, and says which one
// leaves the pencil unable to draw (each check is soft, so every case is tried):
//   the pencil turned on; E (the eraser) and P twice; a scroll; a window resize; the highlighter
//   then the pencil; the page left and come back to (the quiz blurs meanwhile, use-guard.ts); the
//   calculator opened, dragged over the question and closed; Escape and P; the next question.
// It runs on a Math Endless run from the Library: the same quiz screen (QuizShell, InkLayer) the
// exam uses. The exam page itself is not covered: CI has no seeded exam yet.
// As the seeded student; the seeded questions are invented (scripts/dev/seed-practice-math.ts).
// A step that does not finish in time keeps what the page's main thread was doing
// (support/stuck-page.ts); retries are off so that evidence is never buried by a second try.

test.describe.configure({ retries: 0 });
test.use({ trace: "retain-on-failure" });

const CURRENT = "[data-quiz-frame]:not([data-exiting])";
const pane = (page: Page) => page.locator(`${CURRENT} [data-quiz-pane="question"]`);
const stem = (page: Page) => pane(page).locator("[data-ink-block='stem']").first();
const radios = (page: Page) => pane(page).getByRole("radio");
const layer = (page: Page) => page.locator(`${CURRENT} [data-ink-layer="question"]`);
const tool = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function signIn(page: Page) {
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-dev-as": "dev_seed_student_mid" },
    })
  );
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  await page.addLocatorHandler(
    page.getByRole("dialog", { name: "Today's challenge question" }),
    (d) => d.getByRole("button", { name: "Later" }).click()
  );
}

/** A Math Endless run from the Library, on its first question with answer choices. */
async function startQuiz(page: Page) {
  await signIn(page);
  await page.goto("/dashboard/student?page=library&night=0");
  const way = { timeout: 30_000 };
  await page.locator("[data-ready]").getByRole("button", { name: /^Math/ }).first().click(way);
  await page.getByRole("button", { name: "Practice", exact: true }).click(way);
  await page
    .getByRole("button", { name: /^Endless/ })
    .first()
    .click(way);
  await page
    .getByRole("button", { name: /^Start endless/ })
    .first()
    .click(way);
  await expect(stem(page)).toBeVisible({ timeout: 60_000 });
  await page.addStyleTag({ content: "nextjs-portal { visibility: hidden !important; }" });
  // a typed-answer question first: answer it and go on (two at most; three misses end a run)
  for (let i = 0; i < 2 && (await radios(page).count()) === 0; i++) {
    await page.locator("#quiz-numeric-answer").fill("7");
    await page.getByRole("button", { name: "Submit" }).click();
    await page.getByRole("button", { name: /^Next/ }).click();
    await expect(stem(page)).toBeVisible();
  }
  await expect(radios(page).first()).toBeVisible();
}

const strokes = async (page: Page) => Number((await layer(page).getAttribute("data-strokes")) ?? 0);

/** A short zigzag with the mouse over the question's words, brought into view first. */
async function scribble(page: Page) {
  await stem(page).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(200);
  const box = (await stem(page).boundingBox())!;
  const x = box.x + Math.min(60, box.width / 4);
  const y = box.y + Math.min(box.height / 2, 40);
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(x + i * 12, y + (i % 2 ? 8 : -8));
  await page.mouse.up();
}

/** Whether a scribble now adds one stroke. */
async function draws(page: Page, what: string) {
  const before = await strokes(page);
  await scribble(page);
  await expect
    .poll(() => strokes(page), { message: `${what}: a drag draws`, timeout: 5000 })
    .toBe(before + 1)
    .catch((error: Error) => expect.soft(error, error.message).toBeUndefined());
}

test("the pencil draws after each thing a student may do in a quiz", async ({ page }) => {
  test.setTimeout(240_000);
  const info = test.info();
  await page.setViewportSize({ width: 1440, height: 900 });
  const w = await watchPage(page);
  try {
    await step(w, info, "starting the quiz", () => startQuiz(page), 90_000);
    const run = (what: string, body: () => Promise<void>) => step(w, info, what, body, 30_000);

    await run("the pencil turned on", async () => {
      await tool(page, "Pencil").click();
      await expect(tool(page, "Pencil")).toHaveAttribute("aria-pressed", "true");
      await draws(page, "the pencil turned on");
    });

    await run("E, then P twice", async () => {
      await page.mouse.move(700, 880);
      await page.keyboard.press("e");
      // E picks the eraser: a drag then erases, and draws nothing (as designed)
      await expect
        .soft(tool(page, "Eraser"), "E picks the eraser")
        .toHaveAttribute("aria-pressed", "true");
      const before = await strokes(page);
      await scribble(page);
      await page.waitForTimeout(400);
      expect
        .soft(await strokes(page), "with the eraser a drag adds no stroke")
        .toBeLessThanOrEqual(before);
      // P puts the pencil away and P again brings it back with the pen
      await page.keyboard.press("p");
      await page.keyboard.press("p");
      await expect
        .soft(tool(page, "Pen"), "P twice brings the pen back")
        .toHaveAttribute("aria-pressed", "true");
      await draws(page, "E, then P twice");
    });

    await run("a scroll", async () => {
      const box = (await pane(page).boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, Math.min(box.y + box.height / 2, 600));
      await page.mouse.wheel(0, 400);
      await page.waitForTimeout(300);
      await page.mouse.wheel(0, -200);
      await page.waitForTimeout(300);
      await draws(page, "a scroll");
    });

    await run("a window resize", async () => {
      await page.setViewportSize({ width: 1100, height: 800 });
      await page.waitForTimeout(400);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForTimeout(400);
      await draws(page, "a window resize");
    });

    await run("the highlighter, then the pencil", async () => {
      await tool(page, "Highlight").click();
      await expect(tool(page, "Highlight")).toHaveAttribute("aria-pressed", "true");
      await tool(page, "Pencil").click();
      await expect(tool(page, "Pencil")).toHaveAttribute("aria-pressed", "true");
      await draws(page, "the highlighter, then the pencil");
    });

    await run("the page left and come back to", async () => {
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await expect(page.locator("[data-quiz-shell][data-masked]")).toHaveCount(1);
      await page.mouse.move(720, 450);
      await page.mouse.move(730, 460);
      await expect(page.locator("[data-quiz-shell][data-masked]")).toHaveCount(0);
      await draws(page, "the page left and come back to");
    });

    await run("the calculator opened, dragged over the question and closed", async () => {
      await page.locator("[data-quiz-shell] [data-calculator-trigger]").first().click();
      const bar = page.locator("[data-calculator-titlebar]").first();
      await expect(bar).toBeVisible({ timeout: 15_000 });
      // opening the calculator puts the pencil away (one tool at a time)
      await expect
        .soft(tool(page, "Pencil"), "the calculator puts the pencil away")
        .not.toHaveAttribute("aria-pressed", "true");
      const from = (await bar.boundingBox())!;
      const to = (await stem(page).boundingBox())!;
      await page.mouse.move(from.x + 40, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + 10, { steps: 12 });
      await page.mouse.up();
      await page.getByRole("button", { name: "Close calculator" }).click();
      await expect(bar).toHaveCount(0);
      await tool(page, "Pencil").click();
      await expect(tool(page, "Pencil")).toHaveAttribute("aria-pressed", "true");
      await draws(page, "the calculator opened, dragged over the question and closed");
    });

    await run("Escape, then P", async () => {
      await page.mouse.move(700, 880);
      await page.keyboard.press("Escape");
      await expect(tool(page, "Pencil")).not.toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("p");
      await expect(tool(page, "Pencil")).toHaveAttribute("aria-pressed", "true");
      await draws(page, "Escape, then P");
    });

    await run("the next question", async () => {
      await tool(page, "Pencil").click();
      await radios(page).first().click();
      await page.getByRole("button", { name: "Submit", exact: true }).click();
      const next = page.getByRole("button", { name: /^(Next|Finish|Review)$/ });
      // a miss holds Next for three seconds while it fills (useMissHold)
      await expect(next).not.toHaveAttribute("aria-disabled", "true", { timeout: 10_000 });
      await next.click({ timeout: 15_000 });
      await expect(stem(page)).toBeVisible({ timeout: 15_000 });
      if ((await tool(page, "Pencil").getAttribute("aria-pressed")) !== "true")
        await tool(page, "Pencil").click();
      await draws(page, "the next question");
    });
  } catch (error) {
    if (!w.caught && !(await answering(page)))
      await keepEvidence(w, info, `the test failed while the page did not answer`);
    throw error;
  } finally {
    await releaseWatch(w);
  }
});
