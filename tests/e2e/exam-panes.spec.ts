import { expect, test, type Page } from "@playwright/test";

// How a question is laid out across the quiz's two panes (founder, 2026-12-09, after a whole
// placement exam on the live site), on /dev/exam-panes with made-up questions:
//   - every Reading and Writing question splits: the passage left, the question right, even when
//     the two are stored in one field with only a line break between them;
//   - the left pane's first line sits level with the question's first line, not centered;
//   - a Math question with no figure is one pane, its words one block in a readable column
//     (founder, 2026-12-17: never cut into setup and question);
//   - a Math question with a figure keeps two panes: the figure left, the whole words right;
//   - the divider drags from 25% to 75% either way, by mouse and by arrow keys, after a question
//     has changed too, and keeps its place for the visit.
// Pictures go to exam-panes/ (the `exam-panes` artifact of the E2E workflow).

test.describe.configure({ retries: 0 });

const SIZES = [
  { width: 1440, height: 900, name: "desktop-1440x900", wide: true },
  { width: 1180, height: 820, name: "ipad-landscape-1180x820", wide: true },
  { width: 390, height: 844, name: "phone-390x844", wide: false },
] as const;
const MODES = [
  { night: "1", name: "dark" },
  { night: "0", name: "light" },
] as const;

const present = "[data-quiz-split-frame]:not(:has([data-exiting]))";

/** Moves the dev page to another sample, as Next would (ExamPanesQuiz.tsx). */
async function go(page: Page, index: number) {
  await page.evaluate(
    (i) => (window as unknown as { __examPanesGo?: (n: number) => void }).__examPanesGo?.(i),
    index
  );
}
const left = `${present} [data-quiz-page="left"]`;
const right = `${present} [data-quiz-page="right"]`;

async function open(page: Page, q: string, night = "1") {
  await page.goto(`/dev/exam-panes?q=${q}&night=${night}`);
  await expect(page.locator("[data-quiz-shell]")).toBeVisible({ timeout: 60_000 });
  // the cookie card (shown in CI, whose country is unknown) and the dev overlay are not what these
  // pictures are about
  await page.addStyleTag({
    content:
      "nextjs-portal, .kc { visibility: hidden !important; pointer-events: none !important; }",
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

/** The bottom of the first line of text inside `selector` (its baseline sits a fixed descent above
 *  it, the same for both panes' text), from the top of its scrolling pane. */
async function firstLineBottom(page: Page, selector: string): Promise<number> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const rect = range.getClientRects()[0];
        if (!rect || rect.height === 0) continue;
        const scroll = el.closest("[data-quiz-scroll]")!;
        return rect.bottom - scroll.getBoundingClientRect().top + scroll.scrollTop;
      }
      throw new Error("no text");
    });
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `exam-panes/${name}.png` });
}

for (const size of SIZES) {
  for (const mode of MODES) {
    test.describe(`${size.name} ${mode.name}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test("Reading and Writing: passage left, question right, first lines level", async ({
        page,
      }) => {
        await open(page, "rw", mode.night);
        await shot(page, `rw-${size.name}-${mode.name}`);
        if (!size.wide) return;
        await expect(page.locator(left)).toContainText("Many stories about lost cities");
        await expect(page.locator(left)).not.toContainText("Which choice");
        await expect(page.locator(right)).toContainText("Which choice most logically completes");
        await expect(page.locator(right)).not.toContainText("Many stories");
        const a = await firstLineBottom(page, `${left} [data-quiz-pane="passage"]`);
        const b = await firstLineBottom(page, `${right} [data-ink-block="stem"]`);
        expect(Math.abs(a - b)).toBeLessThanOrEqual(3);
      });

      test("Math with no figure: one pane, the words one block, a readable column", async ({
        page,
      }) => {
        await open(page, "math-plain", mode.night);
        await shot(page, `math-no-figure-${size.name}-${mode.name}`);
        await expect(page.locator(`${present} [data-quiz-page]`)).toHaveCount(1);
        await expect(page.locator(`${present} [data-quiz-pane="passage"]`)).toHaveCount(0);
        const words = page.locator(`${present} [data-ink-block="stem"]`);
        await expect(words).toHaveCount(1);
        await expect(words).toContainText(/A garden center sells[\s\S]*How many large pots/);
        const q = (await words.boundingBox())!;
        expect(q.width).toBeLessThanOrEqual(44 * 16 + 1); // never text across the whole screen
      });

      test("Math with a units note: one pane, the note stays with the question", async ({
        page,
      }) => {
        await open(page, "math-note", mode.night);
        await expect(page.locator(`${present} [data-quiz-pane="passage"]`)).toHaveCount(0);
        await expect(page.locator(`${present} h2[data-ink-block="stem"]`)).toContainText(
          // a number and its unit never part at a line's end: the space between them may not break
          /How many miles[\s\S]*\(Use 1\s+mile/
        );
      });

      test("Math with a figure: two panes, the graph left, the words whole right", async ({
        page,
      }) => {
        await open(page, "math-figure", mode.night);
        await shot(page, `math-figure-${size.name}-${mode.name}`);
        if (!size.wide) return;
        await expect(page.locator(`${left} [data-ink-figure]`)).toHaveCount(1);
        await expect(page.locator(left)).not.toContainText("The graph of");
        await expect(page.locator(right)).toContainText(/The graph of[\s\S]*For what value of/);
      });
    });
  }
}

test.describe("divider", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  const divider = (page: Page) =>
    page.locator(present).getByRole("separator", { name: "Resize passage and question" });
  const share = async (page: Page) => {
    const frame = (await page.locator(`${present}`).first().boundingBox())!;
    const l = (await page.locator(left).boundingBox())!;
    return l.width / frame.width;
  };
  async function dragTo(page: Page, x: number) {
    const box = (await divider(page).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, box.y + box.height / 2, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(300);
  }

  test("drags 25 to 75 either way, after a question change, and keeps its place", async ({
    page,
  }) => {
    for (const night of ["1", "0"]) {
      await page.evaluate(() => sessionStorage.clear()).catch(() => {});
      await open(page, "rw", night);
      const name = night === "1" ? "dark" : "light";
      await shot(page, `divider-50-${name}`);
      expect(await divider(page).getAttribute("aria-valuenow")).toBe("50");

      // the fault on live: after one question slid out and the next in, the line would not move
      await go(page, 4);
      await expect(page.locator(right)).toContainText("For what value of");
      await go(page, 0);
      await expect(page.locator(right)).toContainText("Which choice most logically");
      await page.waitForTimeout(600);

      await dragTo(page, 10);
      await expect(divider(page)).toHaveAttribute("aria-valuenow", "25");
      expect(await share(page)).toBeGreaterThan(0.23);
      expect(await share(page)).toBeLessThan(0.27);
      await shot(page, `divider-25-${name}`);

      await dragTo(page, 1430);
      await expect(divider(page)).toHaveAttribute("aria-valuenow", "75");
      expect(await share(page)).toBeGreaterThan(0.73);
      expect(await share(page)).toBeLessThan(0.77);
      await shot(page, `divider-75-${name}`);

      // arrow keys: five points a press, held at the ends
      await divider(page).focus();
      await page.keyboard.press("ArrowLeft");
      await expect(divider(page)).toHaveAttribute("aria-valuenow", "70");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await expect(divider(page)).toHaveAttribute("aria-valuenow", "75");
      await page.keyboard.press("Home");
      await expect(divider(page)).toHaveAttribute("aria-valuenow", "25");

      // kept for the visit: the next question and a reload start where it was left
      await go(page, 4);
      await expect(divider(page)).toHaveAttribute("aria-valuenow", "25");
      await page.reload();
      await expect(page.locator("[data-quiz-shell]")).toBeVisible({ timeout: 60_000 });
      await expect(divider(page)).toHaveAttribute("aria-valuenow", "25");
    }
  });

  test("a touch drag moves it too", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1180, height: 820 },
      hasTouch: true,
    });
    const page = await context.newPage();
    await open(page, "rw");
    const box = (await divider(page).boundingBox())!;
    const y = box.y + box.height / 2;
    const el = await divider(page).elementHandle();
    const send = (type: string, x: number) =>
      el!.dispatchEvent(type, {
        pointerId: 7,
        pointerType: "touch",
        isPrimary: true,
        button: type === "pointermove" ? -1 : 0,
        buttons: type === "pointerup" ? 0 : 1,
        clientX: x,
        clientY: y,
        bubbles: true,
      });
    await send("pointerdown", box.x + box.width / 2);
    for (const x of [500, 400, 300, 200, 100]) await send("pointermove", x);
    await send("pointerup", 100);
    await expect(divider(page)).toHaveAttribute("aria-valuenow", "25");
    await context.close();
  });
});

// "Larger text" (More) grew only the count in the bottom bar: the words had a size of their own (2026-12-28).
for (const q of ["rw", "math-figure"] as const) {
  test(`Larger text grows the question and its answers, and nothing leaves the screen (${q})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, q, "0");
    const sizes = () =>
      page.evaluate(() =>
        ["[data-ink-block='stem']", "[data-choice-words]"].map((s) =>
          parseFloat(getComputedStyle(document.querySelector(s)!).fontSize)
        )
      );
    const before = await sizes();
    await page.getByRole("button", { name: "More" }).first().click();
    for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Larger text" }).click();
    await page.keyboard.press("Escape");
    const after = await sizes();
    before.forEach((size, i) => expect(after[i] / size).toBeCloseTo(2, 1));
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(over).toBeLessThanOrEqual(0);
  });
}
