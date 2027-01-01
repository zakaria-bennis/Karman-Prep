import { expect, test, type CDPSession, type Page } from "@playwright/test";

// The hand that holds the pen, and the drag that highlights, choose no answer; and what was marked stays on
// its words when the iPad is turned (wave 1, 2027-01-01). Chromium: its touches and pen are sent by hand.

const CURRENT = "[data-quiz-frame]:not([data-exiting])";
const WIDE = { width: 1180, height: 820 };
const TALL = { width: 820, height: 1180 };
test.use({ viewport: WIDE, hasTouch: true });
test.skip(({ browserName }) => browserName !== "chromium", "touch and pen events need Chromium");

type Pt = { x: number; y: number };

async function open(page: Page, question = "rw") {
  await page.goto(`/?set=instant&q=${question}`);
  await expect(page.getByRole("radiogroup")).toBeVisible();
  return page.context().newCDPSession(page);
}
const radios = (page: Page) => page.locator(`${CURRENT} [role="radio"]`);
const picked = (page: Page) => page.locator(`${CURRENT} [role="radio"][aria-checked="true"]`);
const middle = async (page: Page, n: number): Promise<Pt> => {
  const b = (await radios(page).nth(n).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

const pen = (client: CDPSession, type: "mouseMoved" | "mousePressed" | "mouseReleased", p: Pt) =>
  client.send("Input.dispatchMouseEvent", {
    type,
    ...p,
    button: "left",
    buttons: type === "mouseReleased" ? 0 : 1,
    clickCount: 1,
    pointerType: "pen",
    force: 0.5,
  });
const touch = (
  client: CDPSession,
  type: "touchStart" | "touchMove" | "touchEnd",
  p?: Pt,
  radius = 20
) =>
  client.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: p ? [{ ...p, id: 1, radiusX: radius, radiusY: radius }] : [],
  });

/** Where a word of the passage is now. */
const wordBox = (page: Page, word: string) =>
  page.evaluate(
    ([current, word]) => {
      const el = document.querySelector(current)!;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
        const i = t.data.indexOf(word);
        if (i < 0) continue;
        const r = document.createRange();
        r.setStart(t, i);
        r.setEnd(t, i + word.length);
        const b = r.getBoundingClientRect();
        return { x: b.x, y: b.y, width: b.width, height: b.height };
      }
      throw new Error(`no ${word}`);
    },
    [CURRENT, word] as const
  );

test("the hand resting on an answer while the pen writes does not choose it", async ({ page }) => {
  const client = await open(page);
  const at = await wordBox(page, "astronomy");
  const hand = await middle(page, 1);
  await pen(client, "mouseMoved", at);
  await pen(client, "mousePressed", at);
  await pen(client, "mouseMoved", { x: at.x + 50, y: at.y + 5 });
  // the hand comes down as the pen lifts
  await Promise.all([
    pen(client, "mouseReleased", { x: at.x + 50, y: at.y + 5 }),
    touch(client, "touchStart", hand),
    touch(client, "touchEnd"),
  ]);
  await expect(page.locator(`${CURRENT} [data-ink-layer="passage"]`)).toHaveAttribute(
    "data-strokes",
    "1"
  );
  await expect(picked(page)).toHaveCount(0);
});

test("a finger still chooses an answer, and another one after that", async ({ page }) => {
  const client = await open(page);
  for (const n of [1, 2]) {
    const at = await middle(page, n);
    await touch(client, "touchStart", at, 10);
    await touch(client, "touchEnd");
    await expect(radios(page).nth(n)).toHaveAttribute("aria-checked", "true");
  }
});

test("dragging the highlighter over an answer's words does not choose it", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Highlight" }).click();
  const box = (await radios(page).nth(1).boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 70, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 170, y, { steps: 6 });
  await page.mouse.up();
  await expect(picked(page)).toHaveCount(0);
  // a plain press still does
  await page.mouse.click(box.x + 20, y);
  await expect(radios(page).nth(1)).toHaveAttribute("aria-checked", "true");
});

for (const { name, question, word } of [
  { name: "a passage", question: "rw", word: "astronomy" },
  { name: "words that move between one pane and two", question: "rw-one", word: "astronomy" },
  { name: "a question that moves between one pane and two", question: "rw-one", word: "choice" },
])
  test(`a highlight stays on its words when the iPad is turned: ${name}`, async ({ page }) => {
    await open(page, question);
    await page.getByRole("button", { name: "Highlight" }).click();
    const at = await wordBox(page, word);
    await page.mouse.dblclick(at.x + at.width / 2, at.y + at.height / 2);
    const mark = page.locator(`${CURRENT} [data-highlights] span`).first();
    const off = async () => {
      if (!(await mark.count())) return Infinity;
      const [m, w] = [await mark.boundingBox(), await wordBox(page, word)];
      // being drawn again at this moment: measured at the next look
      if (!m) return Infinity;
      return Math.max(Math.abs(m.x - w.x), Math.abs(m.y + m.height / 2 - w.y - w.height / 2));
    };
    await expect.poll(off).toBeLessThan(8);
    for (const size of [TALL, WIDE]) {
      await page.setViewportSize(size);
      await expect.poll(off).toBeLessThan(8);
    }
  });
