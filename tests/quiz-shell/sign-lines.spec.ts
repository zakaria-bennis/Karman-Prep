import { chromium, expect, test, type Page } from "@playwright/test";
import { LINES, signLines } from "./sign-lines";

// "y = 2x + k" was read as "y − 2x + k" (founder, 2027-01-01): on a screen with one pixel per point the lines of the
// signs are thinner than a pixel. Every line of every sign stands out at least 3 to 1 from what is behind it, in the
// words, the answers and the explanation, at every browser zoom and text size (--math-line, math-lines.css).

const LEAST = 3;
const ZOOMS = [0.8, 0.9, 1, 1.1, 1.25];
const SIZES = [100, 125, 150, 175, 200];
/** How far down the page (part of a pixel): a thin line falls between two pixels at some. */
const HEIGHTS = [0, 0.25, 0.5, 0.75];

const open = async (page: Page, theme: string) => {
  await page.goto(`/?set=review&q=signs&world=0&theme=${theme}`);
  await page.locator("[aria-label=Explanation] .katex").first().waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // all that comes in has come in
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((a) => a.finished.catch(() => 0)))
  );
};

/** At this text size, with the page moved down by part of a pixel of the screen. */
const set = (page: Page, size: number, down: number) =>
  page.evaluate(
    ([size, down]) => {
      document
        .querySelector<HTMLElement>("[data-quiz-shell]")!
        .style.setProperty("--quiz-text-scale", String(size / 100));
      document.querySelector<HTMLElement>("[data-ink-block]")!.style.paddingTop =
        `${down / devicePixelRatio}px`;
      return new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done()))
      );
    },
    [size, down]
  );

test.describe.configure({ mode: "parallel" });

// letters are fitted to the pixels on a Chromebook and on Windows, and are not on a Mac or an iPad
for (const hinting of ["full", "none"])
  for (const theme of ["observatory", "ivory"])
    for (const zoom of ZOOMS)
      test(`${theme}, zoom ${Math.round(zoom * 100)}%, hinting ${hinting}`, async ({ baseURL }, {
        project,
      }) => {
        test.skip(project.name !== "quiz-chrome");
        const browser = await chromium.launch({
          ...project.use.launchOptions,
          args: [`--font-render-hinting=${hinting}`],
        });
        const page = await browser.newPage({
          baseURL,
          // what a zoomed browser on a screen 1366 wide gives the page; high, so that one picture holds all of it
          viewport: { width: Math.round(1366 / zoom), height: Math.round(1500 / zoom) },
          deviceScaleFactor: zoom,
          colorScheme: theme === "ivory" ? "light" : "dark",
          reducedMotion: "reduce",
        });
        const bad = new Set<string>();
        let least = Infinity;
        await open(page, theme);
        for (const size of SIZES) {
          const seen = new Set<string>();
          for (const down of HEIGHTS) {
            await set(page, size, down);
            for (const s of await signLines(page)) {
              seen.add(`${s.kind} ${s.where}`);
              least = Math.min(least, s.contrast, s.kind === "equals" ? s.gap : Infinity);
              const name = `${s.kind} in the ${s.where}${s.small ? " (small)" : ""} at text ${size}`;
              if (s.lines < LINES[s.kind]) bad.add(`${name}: ${s.lines} lines at ${down}`);
              else if (s.contrast < LEAST) bad.add(`${name}: ${s.contrast.toFixed(2)} at ${down}`);
              else if (s.kind === "equals" && s.gap < 2)
                bad.add(`${name}: the two lines run together, ${s.gap.toFixed(2)} at ${down}`);
            }
          }
          for (const kind of Object.keys(LINES))
            for (const where of ["words", "answer", "explanation"])
              if (!seen.has(`${kind} ${where}`))
                bad.add(`${kind} in the ${where} was not seen at text ${size}`);
        }
        await browser.close();
        console.log(`lowest ${least.toFixed(2)}`);
        expect([...bad]).toEqual([]);
      });
