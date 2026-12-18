import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { answering, keepEvidence, releaseWatch, step, watchPage } from "./support/stuck-page";

// The founder, 2026-12-09, after a full exam on the live site in Chrome on a MacBook: "even the
// pencil would not draw". The cause found: a stroke begun beside or under the last line of a block
// of text (the question, or the end of a passage) was stored against the character just past the
// end of that text, which can never be found on screen, so the stroke vanished as the pointer
// lifted (dom-anchors.ts, anchor.ts). These tests draw there, with a mouse and with a finger, and
// check the ink is painted where it was drawn, not only counted.
//
// The desktop test also draws after each thing a student may do (each check is soft, so every case
// is tried): the pencil turned on; E (the eraser) and P twice; a scroll; a window resize; the
// highlighter then the pencil; the page left and come back to (the quiz blurs meanwhile,
// use-guard.ts); the calculator opened and closed; Escape and P; the next question.
// It runs on a Math Endless run from the Library: the same quiz screen (QuizShell, InkLayer) the
// exam uses. The exam page itself is not covered: CI has no seeded exam (a form needs 98 to 147
// questions; CI's seed has 40 invented Math questions, scripts/dev/seed-practice-math.ts).
// A step that does not finish in time keeps what the page's main thread was doing
// (support/stuck-page.ts); retries are off so that evidence is never buried by a second try.

test.describe.configure({ retries: 0 });
test.use({ trace: "retain-on-failure" });

type Pt = { x: number; y: number };
/** Where a stroke begins, and which way it runs (1 right, -1 left). */
type Start = Pt & { dir?: 1 | -1 };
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

/** A Math Endless run from the Library on its first question with answer choices, opened at a
 *  phone's width (the Library's Practice page is a pager tab only there, the path every quiz spec
 *  takes), then shown at `size`. */
async function startQuiz(page: Page, size: { width: number; height: number }) {
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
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
  await page.setViewportSize(size);
  await page.mouse.move(size.width / 2, size.height / 2);
  await expect(page.locator("[data-quiz-shell][data-masked]")).toHaveCount(0);
}

const strokes = async (page: Page) => Number((await layer(page).getAttribute("data-strokes")) ?? 0);

/** A zigzag from `from`, 120 px to the right (or the left). */
const zigzag = (from: Start, steps = 12): Pt[] =>
  Array.from({ length: steps + 1 }, (_, i) => ({
    x: from.x + (from.dir ?? 1) * i * 10,
    y: from.y + (i === 0 ? 0 : i % 2 ? 7 : -7),
  }));

async function mouseStroke(page: Page, points: Pt[]) {
  await page.mouse.move(points[0].x, points[0].y);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(p.x, p.y);
  await page.mouse.up();
}

/** UIKit's touch radius for a light and a firm finger on an iPhone. iPhone Safari reports a
 *  finger as twice this wide (WebKit: PointerEvent width = 2 * radiusX), about 42 and 63 px. */
const LIGHT_FINGER = 20.89;
const FIRM_FINGER = 31.34;

/** One finger, the way a phone's browser sends it: an iPhone's light touch unless told. */
async function fingerStroke(client: CDPSession, points: Pt[], radius = LIGHT_FINGER) {
  const at = (p: Pt) => [{ x: p.x, y: p.y, id: 0, radiusX: radius, radiusY: radius }];
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(points[0]) });
  for (const p of points.slice(1))
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(p) });
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** Ink pixels painted on the question's finished canvas within 14 px of a point on screen. */
const inkAt = (page: Page, p: Pt) =>
  layer(page).evaluate((el, p) => {
    const canvas = el.querySelector("canvas")!;
    const r = canvas.getBoundingClientRect();
    const k = canvas.width / r.width;
    const x = Math.max(0, Math.round((p.x - r.left - 14) * k));
    const y = Math.max(0, Math.round((p.y - r.top - 14) * k));
    const side = Math.round(28 * k);
    const data = canvas.getContext("2d")!.getImageData(x, y, side, side).data;
    let painted = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) painted++;
    return painted;
  }, p);

/** Just right of the end of a line of the question's words: where the browser's caret falls past
 *  the end of the text, the place a stroke used to vanish from. The last line when it leaves room;
 *  when it fills the width (how it wraps depends on the font and the screen), the latest line
 *  that does, so the test does not hang on one line's wrapping. Brought into view first. The
 *  stroke runs right where there is room, and back over the words where there is not (a phone). */
async function besideLastLine(page: Page): Promise<Start> {
  await stem(page).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(200);
  const spot = await stem(page).evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const box = el.getBoundingClientRect();
    // one entry per line: its middle and its rightmost word
    const lines: { top: number; bottom: number; right: number }[] = [];
    for (const r of Array.from(range.getClientRects())) {
      if (r.width <= 0) continue;
      const line = lines.find((l) => r.top < l.bottom - 2 && r.bottom > l.top + 2);
      if (line) {
        line.right = Math.max(line.right, r.right);
        line.top = Math.min(line.top, r.top);
        line.bottom = Math.max(line.bottom, r.bottom);
      } else lines.push({ top: r.top, bottom: r.bottom, right: r.right });
    }
    lines.sort((a, b) => a.top - b.top);
    const roomy =
      [...lines].reverse().find((l) => box.right - l.right > 8) ?? lines[lines.length - 1];
    const room = box.right - roomy.right;
    return {
      x: roomy.right + Math.min(12, room / 2),
      y: (roomy.top + roomy.bottom) / 2,
      room,
    };
  });
  expect(spot.room, "room beside a line of the question to begin a stroke").toBeGreaterThan(8);
  return { x: spot.x, y: spot.y, dir: spot.room > 140 ? 1 : -1 };
}

/** Whether a stroke from `from` stays: counted, painted where it began, and placed there. */
async function stays(page: Page, what: string, draw: (points: Pt[]) => Promise<void>, from: Start) {
  const before = await strokes(page);
  await draw(zigzag(from));
  await expect
    .poll(() => strokes(page), { message: `${what}: the stroke is kept`, timeout: 5000 })
    .toBe(before + 1);
  const mid = { x: from.x + (from.dir ?? 1) * 60, y: from.y };
  expect(await inkAt(page, mid), `${what}: ink is painted where it was drawn`).toBeGreaterThan(10);
  // the newest stroke's first point is placed where the pointer came down
  const first = (await layer(page).getAttribute("data-first")) ?? "";
  if (before === 0) {
    const [x, y] = first.split(",").map(Number);
    expect(Math.hypot(x - from.x, y - from.y), `${what}: placed where it began`).toBeLessThan(3);
  }
}

/** A short zigzag with the mouse over the question's words, brought into view first. */
async function scribble(page: Page) {
  await stem(page).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(200);
  const box = (await stem(page).boundingBox())!;
  await mouseStroke(
    page,
    zigzag({ x: box.x + Math.min(60, box.width / 4), y: box.y + Math.min(box.height / 2, 40) })
  );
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

test("with a mouse, a stroke begun beside the question's last line stays", async ({ page }) => {
  test.setTimeout(150_000);
  const info = test.info();
  const w = await watchPage(page);
  try {
    const size = { width: 1440, height: 900 };
    await step(w, info, "starting the quiz", () => startQuiz(page, size), 90_000);
    await step(w, info, "a stroke beside the last line", async () => {
      await tool(page, "Pencil").click();
      await expect(tool(page, "Pencil")).toHaveAttribute("aria-pressed", "true");
      const from = await besideLastLine(page);
      await stays(page, "a mouse beside the last line", (pts) => mouseStroke(page, pts), from);
    });
  } finally {
    await releaseWatch(w);
  }
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true });

  test("a finger draws over the question and beside its last line", async ({ page }) => {
    test.setTimeout(150_000);
    const info = test.info();
    const w = await watchPage(page);
    try {
      await step(w, info, "starting the quiz", () => startQuiz(page, { width: 390, height: 844 }));
      const client = await page.context().newCDPSession(page);
      await step(w, info, "a finger over the words", async () => {
        await tool(page, "Pencil").click();
        await expect(tool(page, "Pencil")).toHaveAttribute("aria-pressed", "true");
        await stem(page).evaluate((el) => el.scrollIntoView({ block: "center" }));
        const box = (await stem(page).boundingBox())!;
        const from = { x: box.x + 16, y: box.y + Math.min(box.height / 2, 14) };
        await stays(page, "a finger over the words", (pts) => fingerStroke(client, pts), from);
      });
      await step(w, info, "a finger beside the last line", async () => {
        const from = await besideLastLine(page);
        await stays(
          page,
          "a finger beside the last line",
          (pts) => fingerStroke(client, pts),
          from
        );
      });
      // founder, 2026-12-10, on his iPhone: "touch when writing on mobile sometimes just doesn't
      // register, especially if I write gentler"
      await step(w, info, "a firm finger, and a slow light one", async () => {
        await stem(page).evaluate((el) => el.scrollIntoView({ block: "center" }));
        const box = (await stem(page).boundingBox())!;
        const from = { x: box.x + 16, y: box.y + Math.min(box.height / 2, 14) };
        const before = await strokes(page);
        await fingerStroke(client, zigzag(from), FIRM_FINGER);
        // slow: 1 px at a time, 40 ms apart
        const slow = Array.from({ length: 41 }, (_, i) => ({ x: from.x + i, y: from.y + 10 }));
        const at = (p: Pt) => [
          { x: p.x, y: p.y, id: 0, radiusX: LIGHT_FINGER, radiusY: LIGHT_FINGER },
        ];
        await client.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: at(slow[0]),
        });
        for (const p of slow.slice(1)) {
          await page.waitForTimeout(40);
          await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(p) });
        }
        await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await expect
          .poll(() => strokes(page), { message: "a firm and a slow light finger", timeout: 5000 })
          .toBe(before + 2);
      });
    } finally {
      await releaseWatch(w);
    }
  });
});

test("the pencil draws after each thing a student may do in a quiz", async ({ page }) => {
  test.setTimeout(240_000);
  const info = test.info();
  const w = await watchPage(page);
  try {
    const size = { width: 1440, height: 900 };
    await step(w, info, "starting the quiz", () => startQuiz(page, size), 90_000);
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
      await page.setViewportSize(size);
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

    await run("the calculator opened and closed", async () => {
      const trigger = page.locator("[data-quiz-shell] [data-calculator-trigger]").first();
      await trigger.click();
      // in the quiz the calculator docks on the left with no title bar (quiz-shell.module.css)
      const win = page.locator("[data-calculator-window]").first();
      await expect(win).toBeVisible({ timeout: 15_000 });
      // opening the calculator puts the pencil away (one tool at a time)
      await expect
        .soft(tool(page, "Pencil"), "the calculator puts the pencil away")
        .not.toHaveAttribute("aria-pressed", "true");
      // nothing inside it is pressed: a press there can leave the calculator's own keypad open,
      // and the next Escape then closes that (the calculator's Escape layers) instead of the pencil
      await trigger.click();
      // a closed calculator stays mounted, hidden (CalculatorScope)
      await expect(win).toBeHidden({ timeout: 10_000 });
      await tool(page, "Pencil").click();
      await expect(tool(page, "Pencil")).toHaveAttribute("aria-pressed", "true");
      await draws(page, "the calculator opened and closed");
    });

    await run("Escape, then P", async () => {
      const top = (await page.locator("[data-quiz-bar='top']").boundingBox())!;
      await page.mouse.move(top.x + top.width / 2, top.y + top.height / 2);
      await page.keyboard.press("Escape");
      // After the pencil has drawn over the question's maths, the first Escape can be taken by its
      // Transfer to Calculator control (TransferControl.tsx, which hides its tip first), so a
      // second press is allowed and noted in the report.
      if ((await tool(page, "Pencil").getAttribute("aria-pressed")) === "true") {
        info.annotations.push({
          type: "note",
          description:
            "Escape: the first press went to Transfer to Calculator; a second put the pencil away",
        });
        await page.keyboard.press("Escape");
      }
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
