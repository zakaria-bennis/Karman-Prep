import { expect, test, type Page } from "@playwright/test";

// With large text on a phone the end of a long answer ran off the screen and under its icons.
// Nothing of a formula may be past its answer's words, or past the edge of the question.

const open = async (page: Page, size: number, q = "wide") => {
  await page.addInitScript((s) => localStorage.setItem("karman-quiz-text-size", String(s)), size);
  await page.goto(`/?set=instant&q=${q}&calc=1`);
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
};

/** How far (px) the widest piece of math reaches past the box its words wrap in, and the smallest size. */
const measure = (page: Page) =>
  page.evaluate(() => {
    let past = 0;
    let smallest = Infinity;
    for (const math of document.querySelectorAll("[data-quiz-shell] .katex-html")) {
      let box = math.parentElement!;
      while (getComputedStyle(box).display.startsWith("inline")) box = box.parentElement!;
      const css = getComputedStyle(box);
      const end = box.getBoundingClientRect().right - parseFloat(css.paddingRight);
      for (const piece of math.children)
        past = Math.max(past, piece.getBoundingClientRect().right - end);
      smallest = Math.min(smallest, parseFloat(getComputedStyle(math).fontSize));
    }
    const screen = document.documentElement;
    const icons = [...document.querySelectorAll("[data-choice-tools]")].map(
      (t) => t.getBoundingClientRect().right
    );
    return {
      past,
      smallest,
      offScreen: screen.scrollWidth > screen.clientWidth || icons.some((x) => x > innerWidth),
    };
  });

for (const [w, h] of [
  [320, 640],
  [390, 844],
  [820, 1180],
  [1440, 900],
] as const)
  for (const size of [100, 200])
    test(`long math stays inside its answer at ${w}x${h}, text ${size}%`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, size);
      await expect.poll(async () => (await measure(page)).past).toBeLessThan(2);
      const now = await measure(page);
      expect(now.offScreen).toBe(false);
      expect(now.smallest).toBeGreaterThanOrEqual(11);
    });

test("fits again when the phone is turned", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page, 200);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await measure(page)).past).toBeLessThan(2);
  const narrow = (await measure(page)).smallest;
  await page.setViewportSize({ width: 844, height: 390 });
  // and back to its full size when there is room again
  await expect.poll(async () => (await measure(page)).smallest).toBeGreaterThan(narrow);
});

for (const width of [320, 360, 390])
  test(`words held together break when they do not fit, ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page, 200, "wide-words");
    const past = () =>
      page.evaluate(() => {
        const pane = document.querySelector("[data-quiz-shell] [data-ink-block='stem']")!;
        const right = pane.getBoundingClientRect().right;
        const texts = document.createTreeWalker(pane, NodeFilter.SHOW_TEXT);
        let past = 0;
        // word by word: the space a line ends on may hang past it, unseen
        while (texts.nextNode())
          for (const word of texts.currentNode.textContent!.matchAll(/\S+/g)) {
            const range = document.createRange();
            range.setStart(texts.currentNode, word.index);
            range.setEnd(texts.currentNode, word.index + word[0].length);
            for (const r of range.getClientRects()) past = Math.max(past, r.right - right);
          }
        return past;
      });
    await expect.poll(past).toBeLessThan(2);
    // where they fit, they are still on one line
    await page.setViewportSize({ width: 1024, height: 700 });
    await expect(page.locator("[data-nowrap][data-loose]")).toHaveCount(0);
  });

// Large text on a phone: "= 25" was cut to "= 2" in the explanation's list of answers, which also slid
// sideways, and the foot of one fraction was printed over the top of the next (blind test, 2027-01-01).
for (const width of [320, 390])
  test(`an explanation at the largest text is whole, and no fraction lies on another, ${width} wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, 200, "wide-steps");
    const gap = () =>
      page.evaluate(() => {
        const [first, second] = [...document.querySelectorAll("[data-ink-block='stem'] .mfrac")];
        return second.getBoundingClientRect().top - first.getBoundingClientRect().bottom;
      });
    await expect.poll(gap).toBeGreaterThanOrEqual(0);
    await page.getByRole("radio").nth(1).click();
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByText("Compare the left sides").first()).toBeVisible();
    const answers = page.locator("[data-choice] .katex");
    await expect(answers.first()).toBeVisible();
    const past = () =>
      page.evaluate(() =>
        Math.max(
          ...[...document.querySelectorAll("[data-quiz-shell] .katex-html > *")].map(
            (piece) => piece.getBoundingClientRect().right - innerWidth
          )
        )
      );
    await expect.poll(past).toBeLessThan(0);
  });
