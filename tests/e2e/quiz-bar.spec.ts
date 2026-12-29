import {
  expect,
  test,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";
import { toChoiceQuestion } from "./support/choice-question";

// The quiz bar after the founder's notes of 2026-12-09:
//  - each answer has its own small X at its right, level with its middle, on every screen; pressing it
//    never picks the answer, and no word runs under it or the calculator icon (founder, 2026-12-28);
//  - the "ABC" eliminator toggle is gone; the bookmark sits in the bar beside Highlight on a
//    computer and an iPad on its side, and stays by the question on a phone and an iPad upright;
//  - under the pointer no tool tips or leaves its center: the bookmark grows a little, Exit only
//    lights, More's lines draw in, a line is drawn under Highlight and a scribble under Pencil.
// As the seeded Pro student, in a Math Endless run (the seeded questions are invented:
// scripts/dev/seed-practice-math.ts). Pictures, night and day, at 1440 x 900, 1180 x 820, 820 x 1180
// and 390 x 844, go to quiz-screens/bar/; one video of the pointer resting on each tool and on an
// answer, then crossing it out, and one of a finger crossing an answer out on a phone, to
// quiz-screens/bar-video/. The E2E workflow uploads quiz-screens/.

const STUDENT = "dev_seed_student_mid";
const CURRENT = "[data-quiz-frame]:not([data-exiting])";
const pane = (page: Page) => page.locator(`${CURRENT} [data-quiz-pane="question"]`);
const stem = (page: Page) => pane(page).locator("[data-ink-block='stem']").first();
const radios = (page: Page) => pane(page).getByRole("radio");
const bar = (page: Page) => page.getByRole("toolbar", { name: "Tools" });

type Look = "light" | "dark";
const SIZES = [
  {
    name: "desktop-1440x900",
    width: 1440,
    height: 900,
    touch: false,
    barBookmark: true,
  },
  {
    name: "ipad-side-1180x820",
    width: 1180,
    height: 820,
    touch: true,
    barBookmark: true,
  },
  {
    name: "ipad-upright-820x1180",
    width: 820,
    height: 1180,
    touch: true,
    barBookmark: false,
  },
  { name: "phone-390x844", width: 390, height: 844, touch: true, barBookmark: false },
  { name: "phone-320x640", width: 320, height: 640, touch: true, barBookmark: false },
] as const;

/** An invented answer, long enough to wrap to two lines beside the tools on a phone. */
const LONG_ANSWER =
  " or any line with the same slope that passes through the point where the graph meets the y-axis";

/** Under a finger, on every answer: the X is at least 44 px, the same x on every row, and level with the
 *  answer's middle. No word, on any line, runs under it or under the calculator icon. */
async function checkTouchTools(page: Page, where: string) {
  const rows = await pane(page)
    .locator("[data-ink-choice]")
    .evaluateAll((els) =>
      els.map((row) => {
        const choice = row.querySelector('[role="radio"]')!;
        const box = choice.getBoundingClientRect();
        const cross = row
          .querySelector('button[aria-label^="Cross out"], button[aria-label^="Restore"]')
          ?.getBoundingClientRect();
        const pill = row.querySelector("[data-transfer-control] > button");
        const pillBox =
          pill && getComputedStyle(pill.parentElement!).opacity !== "0"
            ? pill.getBoundingClientRect()
            : null;
        // the words themselves, line by line (not the boxes round them, which are as wide as the
        // answer whatever the words do)
        const words: DOMRect[] = [];
        const texts = document.createTreeWalker(choice, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
          const r = document.createRange();
          r.selectNodeContents(texts.currentNode);
          words.push(...Array.from(r.getClientRects()).filter((x) => x.width > 2 && x.height > 2));
        }
        const tools = [cross, pillBox].filter((t): t is DOMRect => !!t);
        return {
          right: box.right,
          top: box.top,
          mid: box.top + box.height / 2,
          cross: cross && {
            x: cross.left,
            right: cross.right,
            w: cross.width,
            h: cross.height,
            mid: cross.top + cross.height / 2,
          },
          // a word whose own middle is level with a tool and that reaches into it
          covered: words.filter((w) =>
            tools.some((t) => {
              const mid = w.top + w.height / 2;
              return mid > t.top && mid < t.bottom && w.right > t.left && w.left < t.right;
            })
          ).length,
          textRight: Math.max(...words.map((x) => x.right)),
          lines: Math.round(box.height),
        };
      })
    );
  for (const [i, r] of rows.entries()) {
    const row = `${where} row ${i + 1}`;
    expect(r.covered, `${row}: no word under a tool`).toBe(0);
    expect(r.textRight, `${row}: the words stay inside the answer`).toBeLessThanOrEqual(r.right);
    const cross = r.cross!;
    expect(Math.min(cross.w, cross.h), `${row}: 44 px`).toBeGreaterThanOrEqual(44);
    expect(cross.right, `${row}: inside the answer`).toBeLessThanOrEqual(r.right);
    expect(Math.abs(r.mid - cross.mid), `${row}: level with the middle`).toBeLessThan(2);
  }
  const xs = rows.flatMap((r) => (r.cross ? [r.cross.x] : []));
  if (xs.length)
    expect(Math.max(...xs) - Math.min(...xs), `${where}: same x on every row`).toBeLessThan(1);
  return rows;
}

async function signIn(page: Page) {
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-dev-as": STUDENT },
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

/** Whether the page still answers: a page whose main thread is stuck takes no resize and no
 *  press, and Playwright then waits on it until the test's limit (run 48435456344: a resize to
 *  1440 x 900 waited 223 s on a dark quiz). */
async function answering(page: Page): Promise<string> {
  const probe = page
    .evaluate(() => document.readyState)
    .then(() => "the page still answers")
    .catch(() => "the page is gone");
  const stuck = new Promise<string>((done) =>
    setTimeout(() => done("the page stopped answering: its main thread is busy"), 3000)
  );
  return Promise.race([probe, stuck]);
}

/** A resize that fails within 20 s, saying whether the page still answers. */
async function resize(page: Page, width: number, height: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"late">((done) => (timer = setTimeout(() => done("late"), 20_000)));
  const done = await Promise.race([page.setViewportSize({ width, height }), late]);
  clearTimeout(timer);
  if (done === "late")
    throw new Error(`the resize to ${width} x ${height} did not finish; ${await answering(page)}`);
}

/** A Math Endless run opened from the Library at a phone's width (the path quiz-resume.spec.ts
 *  proves), moved on to the first question with answer choices. */
async function startQuiz(page: Page, look: Look, touch: boolean) {
  await signIn(page);
  await resize(page, 390, 844);
  await page.goto(`/dashboard/student?page=library&night=${look === "dark" ? 1 : 0}`);
  const press = (l: ReturnType<Page["locator"]>) => (touch ? l.tap() : l.click());
  await press(page.locator("[data-ready]").getByRole("button", { name: "Full library, Math" }));
  await press(page.getByRole("button", { name: /^Endless/ }).first());
  await press(page.getByRole("button", { name: /^Start endless/ }).first());
  await expect(stem(page)).toBeVisible({ timeout: 60_000 });
  await page.addStyleTag({ content: "nextjs-portal { visibility: hidden !important; }" });
  await toChoiceQuestion(page, STUDENT);
}

async function open(
  browser: Browser,
  look: Look,
  touch: boolean,
  extra: BrowserContextOptions = {}
) {
  const context = await browser.newContext({
    reducedMotion: "no-preference",
    ...(touch ? { hasTouch: true, isMobile: true } : {}),
    ...extra,
  });
  const page = await context.newPage();
  await startQuiz(page, look, touch);
  return { context, page };
}

const crossButtons = (page: Page) =>
  pane(page).getByRole("button", { name: /^(Cross out|Restore) choice [A-D]$/ });

/** Whether answer `i` is crossed out, from the words a screen reader hears. */
const expectCrossed = (page: Page, i: number, crossed = true) =>
  expect(radios(page).nth(i).getByText(", crossed out")).toHaveCount(crossed ? 1 : 0);

/** Under the pointer no bar tool tips or leaves its center: the bookmark grows about a tenth, the
 *  rest keep their size, and the highlighter's line and the pencil's scribble are drawn. */
async function checkToolMotion(page: Page) {
  await resize(page, 1440, 900);
  await page.waitForTimeout(400);
  for (const name of ["Bookmark", "Highlight", "Pencil", "More", "Exit"] as const) {
    const button = page.getByRole("button", { name, exact: true });
    const icon = button.locator("svg").first();
    const rest = (await icon.boundingBox())!;
    await button.hover();
    await page.waitForTimeout(450);
    const over = (await icon.boundingBox())!;
    const centre = (b: typeof rest) => [b.x + b.width / 2, b.y + b.height / 2];
    const [x0, y0] = centre(rest);
    const [x1, y1] = centre(over);
    expect(Math.abs(x1 - x0), `${name} stays centered`).toBeLessThan(0.75);
    expect(Math.abs(y1 - y0), `${name} stays centered`).toBeLessThan(0.75);
    const grow = over.width / rest.width;
    if (name === "Bookmark") {
      expect(grow).toBeGreaterThan(1.06);
      expect(grow).toBeLessThan(1.14);
    } else expect(Math.abs(grow - 1), `${name} keeps its size`).toBeLessThan(0.01);
    const turn = await icon.evaluate((el) => {
      const t = getComputedStyle(el).transform;
      return t === "none" ? 0 : new DOMMatrix(t).b;
    });
    expect(Math.abs(turn), `${name} does not rotate`).toBeLessThan(0.001);
    if (name === "Highlight" || name === "Pencil") {
      const part = name === "Highlight" ? "fresh" : "scribble";
      const offset = await button
        .locator(`[data-draw="${part}"]`)
        .evaluate((el) => getComputedStyle(el).strokeDashoffset);
      expect(parseFloat(offset), `${name}'s line is drawn`).toBeLessThan(0.01);
    }
    await page.mouse.move(700, 880);
    await page.waitForTimeout(300);
  }
}

for (const look of ["light", "dark"] as const)
  for (const touch of [false, true])
    test(`cross-out inside each answer, the bookmark's place and the tools' hover (${look}, ${touch ? "touch" : "mouse"})`, async ({
      browser,
    }) => {
      test.setTimeout(150_000);
      const { context, page } = await open(browser, look, touch);
      try {
        for (const size of SIZES.filter((s) => s.touch === touch)) {
          await resize(page, size.width, size.height);
          // a window narrowed under a resting pointer leaves it outside, and the quiz then blurs
          // its question (use-guard.ts): the pointer is brought back in before any picture
          if (touch) await page.mouse.move(size.width / 2, size.height - 4);
          await page.waitForTimeout(500);
          const shot = async (what: string) => {
            await expect(page.locator("[data-quiz-shell][data-masked]")).toHaveCount(0);
            await page.screenshot({ path: `quiz-screens/bar/${what}-${look}-${size.name}.png` });
          };

          // every answer has its own X
          await expect(page.getByRole("button", { name: "Answer eliminator" })).toHaveCount(0);
          await expect(crossButtons(page)).toHaveCount(await radios(page).count());

          // the bookmark: in the bar beside Highlight, or by the question; never both
          await expect(page.getByRole("button", { name: "Bookmark", exact: true })).toHaveCount(1);
          const inBar = bar(page).getByRole("button", { name: "Bookmark", exact: true });
          await expect(inBar).toHaveCount(size.barBookmark ? 1 : 0);

          // an invented long answer, so the picture shows words wrapping before the tools
          if (size.width === 390)
            await radios(page)
              .nth(2)
              .evaluate((el, text) => {
                const words = el.querySelector("[data-choice-badge]")!.nextElementSibling!;
                words.append(document.createTextNode(text));
              }, LONG_ANSWER);
          if (touch) {
            const rows = await checkTouchTools(page, size.name);
            if (size.width === 390)
              expect(rows[2].lines, "the long answer wraps").toBeGreaterThan(70);
          }

          const first = radios(page).first();
          const cross = crossButtons(page).first();
          const before = (await first.boundingBox())!;
          // always there; a finger has 44 px to press
          await expect(cross).toBeVisible();
          if (touch) {
            const b = (await cross.boundingBox())!;
            expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
          } else await first.hover();
          await page.waitForTimeout(350);
          // nothing in the answer moves or grows under the pointer
          expect(await first.boundingBox()).toEqual(before);
          await shot("choices");

          // crossing out never picks: the answer is grayed and cannot be pressed until restored
          await (touch ? cross.tap() : cross.click());
          await expect(first).toBeDisabled();
          await expectCrossed(page, 0);
          await expect(cross).toHaveAttribute("aria-pressed", "true");
          await expect(first).toHaveAttribute("aria-checked", "false");
          await page.mouse.move(2, 2);
          await page.waitForTimeout(350);
          await shot("crossed");
          const restore = pane(page).getByRole("button", { name: "Restore choice A", exact: true });
          await (touch ? restore.tap() : restore.click());
          await expectCrossed(page, 0, false);
          await expect(first).toBeEnabled();

          if (touch) {
            // a press near the answer's right edge, just left of its icons, still picks it
            const n2 = await radios(page).count();
            const at =
              (await radios(page).last().getAttribute("aria-checked")) === "true" ? n2 - 2 : n2 - 1;
            const target = radios(page).nth(at);
            // On a short phone the answer can sit under the bar at the foot of the screen (run
            // 48435456344: at 320 x 640 the finger pressed Submit). It is brought to the middle
            // first, and the point is checked to be the answer itself.
            await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
            await page.waitForTimeout(350);
            const box = (await target.boundingBox())!;
            const point = { x: box.x + box.width - 100, y: box.y + 28 };
            expect(
              await target.evaluate((el, p) => {
                const hit = document.elementFromPoint(p.x, p.y);
                return !!hit && el.contains(hit);
              }, point),
              `${size.name}: the finger lands on the answer, not on what covers it`
            ).toBe(true);
            await page.touchscreen.tap(point.x, point.y);
            await expect(target).toHaveAttribute("aria-checked", "true");
            await page.waitForTimeout(350);
            // picked, the icons are still clear of its words
            await checkTouchTools(page, `${size.name} picked`);
            await shot("picked");
          }
        }
        if (!touch) await checkToolMotion(page);
      } finally {
        await context.close();
      }
    });

/** A small dot where the pointer is, so the film shows what the pointer rests on. */
async function showPointer(page: Page) {
  await page.evaluate(() => {
    const dot = document.createElement("div");
    dot.setAttribute("aria-hidden", "true");
    dot.style.cssText =
      "position:fixed;left:0;top:0;z-index:2147483647;width:14px;height:14px;margin:-7px 0 0 -7px;" +
      "border-radius:50%;background:rgb(255 255 255/.85);box-shadow:0 0 0 1.5px rgb(0 0 0/.6);" +
      "pointer-events:none;transform:translate(-40px,-40px)";
    document.body.appendChild(dot);
    addEventListener("pointermove", (e) => {
      dot.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    });
  });
}

test("a film of the pointer resting on each tool and on an answer, then crossing it out", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const size = { width: 1440, height: 900 };
  const { context, page } = await open(browser, "dark", false, {
    viewport: size,
    recordVideo: { dir: "quiz-screens/bar-video/", size },
  });
  try {
    await resize(page, size.width, size.height);
    await page.waitForTimeout(400);
    await showPointer(page);
    const at = async (target: ReturnType<Page["locator"]>) => {
      const b = (await target.boundingBox())!;
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 18 });
      await page.waitForTimeout(1100);
    };
    for (const name of ["Bookmark", "Highlight", "Pencil", "More", "Exit"])
      await at(page.getByRole("button", { name, exact: true }));
    const second = radios(page).nth(1);
    await at(second);
    const cross = pane(page)
      .getByRole("button", { name: /^Cross out choice/ })
      .nth(1);
    await at(cross);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(900);
    await expect(second).toBeDisabled();
    await page.mouse.move(700, 880, { steps: 18 });
    await page.waitForTimeout(900);
  } finally {
    const video = page.video();
    await context.close();
    await video?.saveAs("quiz-screens/bar-video/tools-and-cross-out-1440x900.webm");
  }
});

test("a film of a finger crossing an answer out and bringing it back, on a phone", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const size = { width: 390, height: 844 };
  const { context, page } = await open(browser, "light", true, {
    viewport: size,
    recordVideo: { dir: "quiz-screens/bar-video/", size },
  });
  try {
    await resize(page, size.width, size.height);
    await page.waitForTimeout(400);
    await showPointer(page);
    const second = radios(page).nth(1);
    const press = async (target: ReturnType<Page["locator"]>) => {
      const b = (await target.boundingBox())!;
      // the dot shows where the finger lands
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
      await page.waitForTimeout(700);
      await target.tap();
      await page.waitForTimeout(1000);
    };
    await press(crossButtons(page).nth(1));
    await expectCrossed(page, 1);
    await expect(second).toHaveAttribute("aria-checked", "false");
    await press(crossButtons(page).nth(1));
    await expectCrossed(page, 1, false);
    await expect(second).toBeEnabled();
  } finally {
    const video = page.video();
    await context.close();
    await video?.saveAs("quiz-screens/bar-video/cross-out-phone-390x844.webm");
  }
});
