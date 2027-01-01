import { expect, test, type Page } from "@playwright/test";

const CURRENT = "[data-quiz-frame]:not([data-exiting])";

/** Select a word in a block the way a reader would. */
async function selectWord(page: Page, block: string, word: string) {
  await page.evaluate(
    ([block, word]) => {
      const el = document.querySelector(
        `[data-quiz-frame]:not([data-exiting]) [data-ink-block="${block}"]`
      )!;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
        const i = t.data.indexOf(word);
        if (i < 0) continue;
        const r = document.createRange();
        r.setStart(t, i);
        r.setEnd(t, i + word.length);
        const sel = window.getSelection()!;
        sel.removeAllRanges();
        sel.addRange(r);
        return;
      }
      throw new Error(word);
    },
    [block, word] as const
  );
}
const count = (page: Page) =>
  page
    .locator(`${CURRENT} [data-quiz-pane="passage"] [data-highlights]`)
    .getAttribute("data-highlights");

test.describe("desktop", () => {
  test.use({ viewport: { width: 1180, height: 820 } });

  test("highlight, recolor, add a note, and remove", async ({ page }) => {
    await page.goto("/?set=instant&q=rw");
    await page.getByRole("button", { name: "Highlight" }).click();
    await selectWord(page, "passage", "astronomy club");
    await expect.poll(() => count(page)).toBe("1");
    const mark = (await page.locator(`${CURRENT} [data-highlights] span`).first().boundingBox())!;
    const press = () => page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await press();
    const menu = page.getByRole("toolbar", { name: "Highlight", exact: true });
    await expect(menu).toBeVisible();
    await menu.getByRole("radio", { name: "Color 2" }).click();
    await expect(menu.getByRole("radio", { name: "Color 2" })).toBeChecked();
    // a note is kept as it is typed: there is nothing to save
    await menu.getByRole("button", { name: "Note" }).click();
    await menu.getByLabel("Note", { exact: true }).fill("Who counted the stars");
    await page.mouse.click(mark.x, mark.y + 300);
    await expect(menu).toHaveCount(0);
    await press();
    await expect(menu.getByLabel("Note", { exact: true })).toHaveValue("Who counted the stars");
    await menu.getByRole("button", { name: "Remove" }).click();
    await expect.poll(() => count(page)).toBe("0");
  });

  test("a highlight is reached, opened and removed from the keyboard", async ({ page }) => {
    await page.goto("/?set=instant&q=rw");
    await page.getByRole("button", { name: "Highlight" }).click();
    await selectWord(page, "passage", "astronomy club");
    await expect.poll(() => count(page)).toBe("1");
    await page.getByRole("button", { name: "Highlight 1 of 1" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("toolbar", { name: "Highlight", exact: true })).toBeVisible();
    await page.keyboard.press("Delete");
    await expect.poll(() => count(page)).toBe("0");
  });

  /** How far the first highlight stands from a word of the passage, in pixels. */
  const offTheWord = (page: Page, word: string) =>
    page.evaluate((word) => {
      const now = "[data-quiz-frame]:not([data-exiting])";
      const el = document.querySelector(`${now} [data-ink-block="passage"]`)!;
      const mark = document.querySelector(`${now} [data-highlights] span`)!.getBoundingClientRect();
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let t = w.nextNode() as Text | null; t; t = w.nextNode() as Text | null) {
        const i = t.data.indexOf(word);
        if (i < 0) continue;
        const r = document.createRange();
        r.setStart(t, i);
        r.setEnd(t, i + word.length);
        const b = r.getBoundingClientRect();
        return Math.max(Math.abs(mark.x - b.x), Math.abs(mark.y - b.y));
      }
      return Infinity;
    }, word);

  for (const told of [true, false])
    test(`a highlight follows its words when the layout changes${told ? "" : ", though no change of size is told"}`, async ({
      page,
    }) => {
      if (!told)
        await page.addInitScript(() => {
          window.ResizeObserver = class {
            observe() {}
            unobserve() {}
            disconnect() {}
          };
        });
      await page.goto("/?set=instant&q=rw");
      await page.getByRole("button", { name: "Highlight" }).click();
      await selectWord(page, "passage", "hilltop");
      await expect.poll(() => count(page)).toBe("1");
      for (const size of [
        { width: 820, height: 1180 },
        { width: 390, height: 844 },
        { width: 844, height: 390 },
        { width: 390, height: 844 },
      ]) {
        await page.setViewportSize(size);
        await expect.poll(() => offTheWord(page, "hilltop")).toBeLessThan(4);
      }
    });

  test("with the pencil on, dragging draws and never opens the menu", async ({ page }) => {
    await page.goto("/?set=instant&q=rw");
    await page.getByRole("button", { name: "Pencil" }).click();
    const box = (await page.locator(`${CURRENT} [data-ink-block="passage"]`).boundingBox())!;
    await page.mouse.move(box.x + 20, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + 200, box.y + 10, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByRole("toolbar", { name: "Highlight", exact: true })).toHaveCount(0);
  });
});

test.describe("phone", () => {
  test.skip(({ browserName }) => browserName === "firefox", "Firefox has no mobile emulation");
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("the menu of a highlight sits clear of its words", async ({ page }) => {
    await page.goto("/?set=instant&q=rw");
    await page.getByRole("button", { name: "Highlight", exact: true }).click();
    await selectWord(page, "passage", "astronomy");
    await expect.poll(() => count(page)).toBe("1");
    const mark = (await page.locator(`${CURRENT} [data-highlights] span`).first().boundingBox())!;
    await page.touchscreen.tap(mark.x + mark.width / 2, mark.y + mark.height / 2);
    const shown = page.getByRole("toolbar", { name: "Highlight", exact: true });
    await expect(shown).toBeVisible();
    const menu = (await shown.boundingBox())!;
    expect(menu.y >= mark.y + mark.height - 1 || menu.y + menu.height <= mark.y + 1).toBe(true);
  });
});
