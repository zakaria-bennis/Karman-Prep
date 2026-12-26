import { expect, test, type Page } from "@playwright/test";

// The highlighter inside the student portal (founder, 2026-12-09: "the highlighting feature doesn't
// work"). The portal shell turns text selection off for everything (shell.module.css, founder
// 2026-11-16), and the highlighter reads the browser's selection (AnnotationLayer.tsx), so in the
// portal a drag across words made no highlight. These tests drag across words with a real mouse
// (and, on a phone, the way a long press hands over to the browser), as the seeded Pro student, in
// a Math Endless run. The seeded questions are invented (scripts/dev/seed-practice-math.ts).
//
// Pictures of a made highlight and its small menu, night and day, at 1440 x 900 and 390 x 844, are
// saved to quiz-screens/ and uploaded by the E2E workflow as the `quiz-screens` artifact.

const CURRENT = "[data-quiz-frame]:not([data-exiting])";
const pane = (page: Page) => page.locator(`${CURRENT} [data-quiz-pane="question"]`);
const stem = (page: Page) => pane(page).locator("[data-ink-block='stem']").first();
const highlights = (page: Page) =>
  pane(page).locator("[data-highlights]").getAttribute("data-highlights");
const strokes = (page: Page) => pane(page).locator("[data-ink-layer]").getAttribute("data-strokes");
const selected = (page: Page) => page.evaluate(() => window.getSelection()?.toString() ?? "");
const menu = (page: Page) => page.getByRole("toolbar", { name: "Highlight", exact: true });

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

/** A Math Endless run, opened from the Library the way quiz-resume.spec.ts does (at a phone's
 *  width, the path that test proves), in the look asked for. */
async function startQuiz(page: Page, look: "dark" | "light", tap = false) {
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/dashboard/student?page=library&night=${look === "dark" ? 1 : 0}`);
  const press = (l: ReturnType<Page["locator"]>) => (tap ? l.tap() : l.click());
  await press(page.locator("[data-ready]").getByRole("button", { name: "Full library, Math" }));
  await press(page.getByRole("button", { name: "Practice", exact: true }));
  await press(page.getByRole("button", { name: /^Endless/ }).first());
  await press(page.getByRole("button", { name: /^Start endless/ }).first());
  await expect(stem(page)).toBeVisible({ timeout: 60_000 });
  // the dev server's issues badge is not part of the page a student sees
  await page.addStyleTag({ content: "nextjs-portal { visibility: hidden !important; }" });
}

/** Where two neighbouring words of the question's own text lie on screen: the start of the first
 *  and the end of the second, on one line. */
async function twoWords(page: Page) {
  const box = await stem(page).evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
      if (t.parentElement?.closest(".katex, [data-transfer-control], button")) continue;
      const m = /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.exec(t.data);
      if (!m) continue;
      const r = document.createRange();
      r.setStart(t, m.index);
      r.setEnd(t, m.index + m[0].length);
      const rects = Array.from(r.getClientRects()).filter((x) => x.width > 0);
      if (rects.length !== 1) continue;
      const b = rects[0];
      return { x0: b.left, x1: b.right, y: b.top + b.height / 2, words: m[0] };
    }
    return null;
  });
  expect(box, "the question has two words of plain text on one line").not.toBeNull();
  return box!;
}

/** A picture of the quiz as a student sees it. The quiz blurs its question whenever the pointer
 *  leaves the window (use-guard.ts): a window made narrower under a resting pointer leaves it
 *  outside, so the pointer is brought back in, and the picture waits for the question to clear. */
async function shoot(page: Page, path: string) {
  const size = page.viewportSize()!;
  await page.mouse.move(size.width - 6, size.height / 2);
  await expect(page.locator("[data-quiz-shell][data-masked]")).toHaveCount(0);
  await expect(stem(page)).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path });
}

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
}

for (const look of ["light", "dark"] as const) {
  test(`with the highlighter on, a mouse drag across words highlights them (${look})`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await startQuiz(page, look);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(400);
    await expect(highlights(page)).resolves.toBe("0");

    await page.getByRole("button", { name: "Highlight", exact: true }).click();
    const w = await twoWords(page);
    await drag(page, { x: w.x0 + 1, y: w.y }, { x: w.x1 - 1, y: w.y });

    await expect.poll(() => highlights(page), { timeout: 5000 }).toBe("1");
    // the words are not left selected (nothing to copy) once the highlight is made
    await expect.poll(() => selected(page)).toBe("");
    await page.waitForTimeout(500);
    await shoot(page, `quiz-screens/highlight-${look}-desktop.png`);

    // pressing the highlight opens its small menu
    const mark = (await pane(page).locator("[data-highlights] span").first().boundingBox())!;
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await expect(menu(page)).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `quiz-screens/highlight-menu-${look}-desktop.png` });
    expect(await page.locator("[data-quiz-shell][data-masked]").count()).toBe(0);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);

    // the same highlight on a phone's screen, and its menu
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(600);
    await expect.poll(() => highlights(page)).toBe("1");
    await shoot(page, `quiz-screens/highlight-${look}-phone.png`);
    const small = (await pane(page).locator("[data-highlights] span").first().boundingBox())!;
    await page.mouse.click(small.x + small.width / 2, small.y + small.height / 2);
    await expect(menu(page)).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `quiz-screens/highlight-menu-${look}-phone.png` });
    expect(await page.locator("[data-quiz-shell][data-masked]").count()).toBe(0);
  });
}

/** An invented passage, longer than any seeded question, added under the question's own words so a
 *  highlight can be made on a line in its middle. (The seeded questions are short Math ones.) */
const PASSAGE =
  "The keeper of the Harrowgate light kept a log of every ship that passed the point. In the " +
  "spring of one year she counted more fishing boats than in the three years before it, and she " +
  "wrote that the cold current had moved closer to the shore. Her neighbors doubted her, since " +
  "the catch in the harbor had not changed. By autumn, though, the boats that stayed near the " +
  "point came home with twice the fish of those that sailed farther out, and the log was copied " +
  "into the town's records. Later readers used it to argue that a single careful watcher can " +
  "notice a change long before a whole town agrees that it has happened.";

/** Two neighbouring words on the first line of the question's text, or on the line in the middle
 *  of it: where they lie on screen. */
async function wordsOn(page: Page, line: "first" | "middle") {
  const box = await stem(page).evaluate((el, which) => {
    const found: { x0: number; x1: number; y: number; top: number; bottom: number }[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
      if (t.parentElement?.closest(".katex, [data-transfer-control], button")) continue;
      const words = /[A-Za-z]{3,}\s+[A-Za-z]{3,}/g;
      for (let m = words.exec(t.data); m; m = words.exec(t.data)) {
        const r = document.createRange();
        r.setStart(t, m.index);
        r.setEnd(t, m.index + m[0].length);
        const rects = Array.from(r.getClientRects()).filter((x) => x.width > 0);
        if (rects.length !== 1) continue;
        const b = rects[0];
        found.push({
          x0: b.left,
          x1: b.right,
          y: b.top + b.height / 2,
          top: b.top,
          bottom: b.bottom,
        });
      }
    }
    if (!found.length) return null;
    const lines = [...new Set(found.map((f) => Math.round(f.top)))].sort((a, b) => a - b);
    const top = which === "first" ? lines[0] : lines[Math.floor(lines.length / 2)];
    const all = lines.map((l) => found.filter((f) => Math.round(f.top) === l));
    const at = all[lines.indexOf(top)];
    const block = el.getBoundingClientRect();
    return { ...at[0], lines: lines.length, blockBottom: block.bottom };
  }, line);
  expect(box, `the text has two words on its ${line} line`).not.toBeNull();
  return box!;
}

// The highlight's pane goes above the words when there is room on screen (the strip above the
// first line counts), otherwise under the whole block of text: never over the lines that come
// straight after the highlight, the ones a student reads next. At 390 wide it stays inside the
// card. (Review of 2026-12-09.)
for (const look of ["light", "dark"] as const) {
  for (const size of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "phone", width: 390, height: 844 },
  ] as const) {
    test(`the highlight's pane leaves the next lines clear: first and middle lines (${look}, ${size.name})`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await startQuiz(page, look);
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.waitForTimeout(400);
      await stem(page).evaluate((el, text) => {
        const p = document.createElement("p");
        p.textContent = text;
        p.style.marginTop = "0.8em";
        el.appendChild(p);
      }, PASSAGE);
      await page.getByRole("button", { name: "Highlight", exact: true }).click();
      // the card of glass is drawn --pane-gap in from the pane's edges (quiz-shell.module.css)
      const paneBox = (await pane(page).boundingBox())!;
      const gap = await pane(page).evaluate(
        (el) => parseFloat(getComputedStyle(el).getPropertyValue("--pane-gap")) || 0
      );
      const card = { x: paneBox.x + gap, width: paneBox.width - 2 * gap };
      const bar = (await page.locator("[data-quiz-bar='top']").boundingBox())!;

      let made = 0;
      for (const line of ["first", "middle"] as const) {
        let w = await wordsOn(page, line);
        // A question with a table pushes the line under the foot of a phone's screen (2026-12-16):
        // it is scrolled to the middle first, as a student would.
        const room = (await pane(page).boundingBox())!;
        if (w.bottom > Math.min(room.y + room.height, size.height) - 140) {
          await stem(page).evaluate(
            (el, by) => {
              let box: HTMLElement | null = el as HTMLElement;
              while (
                box &&
                !(
                  box.scrollHeight > box.clientHeight + 1 &&
                  /auto|scroll/.test(getComputedStyle(box).overflowY)
                )
              )
                box = box.parentElement;
              (box ?? document.scrollingElement!).scrollBy({ top: by, behavior: "instant" });
            },
            w.y - size.height / 2
          );
          await page.waitForTimeout(300);
          w = await wordsOn(page, line);
        }
        expect(
          await page.evaluate(
            ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-ink-block="stem"]'),
            { x: w.x0 + 1, y: w.y }
          ),
          `the ${line} line is on screen, with nothing over it`
        ).toBe(true);
        if (line === "middle")
          expect(w.lines, "the passage runs to several lines").toBeGreaterThan(4);
        await drag(page, { x: w.x0 + 1, y: w.y }, { x: w.x1 - 1, y: w.y });
        made += 1;
        await expect.poll(() => highlights(page), { timeout: 5000 }).toBe(String(made));
        await expect.poll(() => selected(page)).toBe("");
        await page.mouse.click((w.x0 + w.x1) / 2, w.y);
        await expect(menu(page)).toBeVisible();
        await page.waitForTimeout(400);
        const m = (await menu(page).boundingBox({ timeout: 5000 }))!;
        const above = m.y + m.height <= w.top + 1;
        const underBlock = m.y >= w.blockBottom - 1;
        expect(
          above || underBlock,
          `${line} line: the pane is above the words or under the text`
        ).toBe(true);
        // there was room above the words, so it went there
        if (w.top - bar.y - bar.height > Math.max(m.height, 54) + 14)
          expect(above, `${line} line: above`).toBe(true);
        expect(m.y, `${line} line: clear of the top bar`).toBeGreaterThanOrEqual(
          bar.y + bar.height
        );
        expect(m.x, `${line} line: inside the card`).toBeGreaterThanOrEqual(card.x);
        expect(m.x + m.width, `${line} line: inside the card`).toBeLessThanOrEqual(
          card.x + card.width
        );
        await page.screenshot({
          path: `quiz-screens/highlight-pane-${line}-${look}-${size.name}.png`,
        });
        expect(await page.locator("[data-quiz-shell][data-masked]").count()).toBe(0);
        await page.keyboard.press("Escape");
        await expect(menu(page)).toHaveCount(0);
      }
    });
  }
}

test("a page that changes size takes an open menu along, and a note being written stays open", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await startQuiz(page, "light");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Highlight", exact: true }).click();
  const w = await twoWords(page);
  await drag(page, { x: w.x0 + 1, y: w.y }, { x: w.x1 - 1, y: w.y });
  await expect.poll(() => highlights(page)).toBe("1");
  await page.mouse.click((w.x0 + w.x1) / 2, w.y);
  await menu(page).getByRole("button", { name: "Note" }).click();
  const note = menu(page).getByRole("textbox", { name: "Note" });
  await note.pressSequentially("half a");
  // a picture that comes late pushes the words down (2026-12-24: the menu closed under the student)
  await stem(page).evaluate((el) => {
    const late = document.createElement("div");
    late.style.height = "120px";
    el.prepend(late);
  });
  await expect.poll(async () => (await twoWords(page)).y).toBeGreaterThan(w.y + 60);
  await page.waitForTimeout(400);
  await note.pressSequentially(" note");
  await expect(note).toHaveValue("half a note");
  const [m, now] = [(await menu(page).boundingBox({ timeout: 5000 }))!, await twoWords(page)];
  const bar = (await page.locator("[data-quiz-bar='top']").boundingBox())!;
  expect(m.y, "clear of the top bar").toBeGreaterThanOrEqual(bar.y + bar.height);
  const [above, under] = [now.y - (m.y + m.height), m.y - now.y];
  expect(Math.max(above, under), "clear of the words it belongs to").toBeGreaterThan(8);
  if (above > 0) expect(above, "right above them").toBeLessThan(40);
});

test("with the highlighter off nothing can be selected; on, words cannot be copied or dragged out", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await startQuiz(page, "light");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);

  // off: a drag selects nothing (founder, 2026-11-16)
  const w = await twoWords(page);
  await drag(page, { x: w.x0 + 1, y: w.y }, { x: w.x1 - 1, y: w.y });
  expect(await selected(page)).toBe("");
  expect(await stem(page).evaluate((el) => getComputedStyle(el).userSelect)).toBe("none");
  await expect(highlights(page)).resolves.toBe("0");

  // on: the words can be selected, but a copy, a cut or a drag of them is refused
  await page.getByRole("button", { name: "Highlight", exact: true }).click();
  expect(await stem(page).evaluate((el) => getComputedStyle(el).userSelect)).toBe("text");
  const refused = await stem(page).evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    const sel = window.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(r);
    const send = (e: Event) => {
      el.dispatchEvent(e);
      return e.defaultPrevented;
    };
    const opts = { bubbles: true, cancelable: true };
    return {
      copy: send(new ClipboardEvent("copy", opts)),
      cut: send(new ClipboardEvent("cut", opts)),
      drag: send(new DragEvent("dragstart", opts)),
    };
  });
  expect(refused).toEqual({ copy: true, cut: true, drag: true });
  // and the selection made above was highlighted at once, then let go
  await expect.poll(() => highlights(page)).toBe("1");
  await expect.poll(() => selected(page)).toBe("");
});

test("with the pencil on, a drag draws and never selects or highlights", async ({ page }) => {
  test.setTimeout(180_000);
  await startQuiz(page, "light");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  // the highlighter first, then the pencil: one tool at a time puts the highlighter away
  await page.getByRole("button", { name: "Highlight", exact: true }).click();
  await page.getByRole("button", { name: "Pencil", exact: true }).click();
  expect(await stem(page).evaluate((el) => getComputedStyle(el).userSelect)).toBe("none");
  const w = await twoWords(page);
  await drag(page, { x: w.x0 + 1, y: w.y }, { x: w.x1 - 1, y: w.y + 4 });
  await expect.poll(() => strokes(page)).toBe("1");
  expect(await selected(page)).toBe("");
  await expect(highlights(page)).resolves.toBe("0");
});

test("the keyboard: Shift and the arrows select, and letting go of Shift highlights", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await startQuiz(page, "light");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Highlight", exact: true }).click();
  await twoWords(page);
  await page.keyboard.down("Shift");
  // Chrome grows a selection from the keyboard only once there is one (or with caret browsing on,
  // F7): a click on plain text leaves a caret it will not extend. So the first letter of the
  // question's text is selected here, with Shift already held, as a caret-browsing student's would be.
  await stem(page).evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
      if (t.parentElement?.closest(".katex, [data-transfer-control], button")) continue;
      const at = t.data.search(/[A-Za-z]/);
      if (at < 0) continue;
      const r = document.createRange();
      r.setStart(t, at);
      r.setEnd(t, at + 1);
      const sel = window.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(r);
      return;
    }
  });
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(120);
  }
  // the arrows grew it (the quiz's own Back and Next keys leave Shift and an arrow alone)
  expect((await selected(page)).length, "Shift and the arrows grew the selection").toBeGreaterThan(
    4
  );
  // still held: nothing is highlighted yet, so the selection can keep growing
  await expect(highlights(page)).resolves.toBe("0");
  await page.keyboard.up("Shift");
  await expect.poll(() => highlights(page), { timeout: 5000 }).toBe("1");
  await expect.poll(() => selected(page)).toBe("");
});

test.describe("a phone (touch)", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("a long press's selection is highlighted once it rests, and its menu leaves the next lines clear", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await startQuiz(page, "light", true);
    await page.getByRole("button", { name: "Highlight", exact: true }).tap();
    expect(await stem(page).evaluate((el) => getComputedStyle(el).userSelect)).toBe("text");
    // A long press: the finger comes down, the browser takes the press over to select a word
    // (pointercancel), and the selection grows while the finger moves. An emulated browser cannot
    // make the native selection itself, so the page is handed the same events in that order.
    const grown = await stem(page).evaluate(async (el) => {
      const send = (type: string) =>
        el.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerType: "touch", isPrimary: true })
        );
      send("pointerdown");
      send("pointercancel");
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      // the question's own words: a math label or the hidden "Transfer to Calculator" cannot be selected
      const own = (n: Text) =>
        !n.parentElement?.closest(".katex, [data-transfer-control], button") &&
        /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(n.data);
      let t = walker.nextNode() as Text | null;
      while (t && !own(t)) t = walker.nextNode() as Text | null;
      if (!t) return null;
      const m = /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.exec(t.data)!;
      const sel = window.getSelection()!;
      const r = document.createRange();
      r.setStart(t, m.index);
      // the first word, then (a moment later, the finger still moving) both words
      r.setEnd(t, m.index + m[0].indexOf(" "));
      sel.removeAllRanges();
      sel.addRange(r);
      await new Promise((ok) => setTimeout(ok, 250));
      const kept = sel.toString();
      sel.getRangeAt(0).setEnd(t, m.index + m[0].length);
      return { kept, words: m[0] };
    });
    expect(grown).not.toBeNull();
    // 250 ms after the first word nothing was highlighted yet: the selection was still growing
    expect(grown!.kept.length).toBeGreaterThan(0);
    await expect.poll(() => highlights(page), { timeout: 5000 }).toBe("1");
    await expect.poll(() => selected(page)).toBe("");

    const mark = (await pane(page).locator("[data-highlights] span").first().boundingBox())!;
    await page.touchscreen.tap(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await expect(menu(page)).toBeVisible();
    const box = (await menu(page).boundingBox({ timeout: 5000 }))!;
    const block = (await stem(page).boundingBox())!;
    // above the highlight, or under the whole question: never over the line after it
    expect(box.y + box.height <= mark.y + 1 || box.y >= block.y + block.height - 1).toBe(true);
    await page.waitForTimeout(400);
    await page.screenshot({ path: "quiz-screens/highlight-menu-light-phone-touch.png" });
  });
});
