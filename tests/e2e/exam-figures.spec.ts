import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// The two figure faults the founder hit in a placement exam (2026-12-09), on the real quiz screen
// (/dev/glass-tints, made-up questions from src/app/dev/glass-tints/figure-questions.ts):
//   - a not-to-scale triangle whose small right triangle at the tip was crushed when drawn true to
//     its numbers (2 and 30 on one line): now spread out, its labels apart;
//   - two histograms stacked so tall that only one fit on a laptop: now side by side on a laptop and
//     an iPad held sideways, each half as wide; stacked on a phone, each fully on screen.
// Each is looked at in the dark and the light, on a laptop (1440x900), an iPad held sideways and a
// phone. "Before" pictures: the triangle as traced (q=triangle-traced, drawn to its numbers, as the
// not-to-scale one was drawn), and the histograms forced back into one column. Text is measured on
// screen, never eyeballed. Pictures go to exam-figures/ (the `exam-figures` artifact of the E2E
// workflow).

test.describe.configure({ retries: 0 });

const OUT = "exam-figures";
const SIZES = [
  { name: "laptop-1440x900", width: 1440, height: 900, phone: false },
  { name: "ipad-landscape-1180x820", width: 1180, height: 820, phone: false },
  { name: "phone-390x844", width: 390, height: 844, phone: true },
] as const;
const MODES = [
  { name: "dark", night: "1" },
  { name: "light", night: "0" },
] as const;
const HIDE_DEV =
  "nextjs-portal,[data-floating-mode],[role='dialog'][aria-labelledby='replay-consent-title']{display:none!important}";
/** The old layout: a list of graphs in one column, each the column's full width. */
const ONE_COLUMN =
  '[data-figure-stack="pair"]{display:flex!important;flex-direction:column!important}';

async function open(page: Page, q: string, night: string, figures: number) {
  await page.goto(`/dev/glass-tints?q=${q}&night=${night}&state=open`);
  await page.waitForSelector("[data-quiz-shell]", { timeout: 60_000 });
  await page.addStyleTag({ content: HIDE_DEV });
  await expect(page.locator("[data-ink-figure] svg[data-figure-view]")).toHaveCount(figures, {
    timeout: 30_000,
  });
  // the figure draws itself in, and its box settles to the measured width
  await page.waitForTimeout(1500);
}

type Measured = {
  figures: { left: number; right: number; top: number; bottom: number; fontPx: number }[];
  labels: { text: string; left: number; right: number; top: number; bottom: number }[];
  viewport: { width: number; height: number };
  scrollWidth: number;
};

/** Every figure's box on screen and its house font size on screen; every label's box. */
function measure(page: Page): Promise<Measured> {
  return page.evaluate(() => {
    const svgs = [
      ...document.querySelectorAll<SVGSVGElement>("[data-ink-figure] svg[data-figure-view]"),
    ];
    return {
      figures: svgs.map((svg) => {
        const r = svg.getBoundingClientRect();
        const unit = r.width / svg.viewBox.baseVal.width;
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, fontPx: 15 * unit };
      }),
      labels: svgs.flatMap((svg) =>
        [...svg.querySelectorAll<SVGTextElement>("text[data-part]")].map((t) => {
          const r = t.getBoundingClientRect();
          return {
            text: t.textContent ?? "",
            left: r.left,
            right: r.right,
            top: r.top,
            bottom: r.bottom,
          };
        })
      ),
      viewport: { width: window.innerWidth, height: window.innerHeight },
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
}

const overlaps = (a: Measured["labels"][number], b: Measured["labels"][number]) =>
  a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;

mkdirSync(OUT, { recursive: true });

for (const size of SIZES) {
  for (const mode of MODES) {
    test.describe(`${size.name} ${mode.name}`, () => {
      test.use({
        viewport: { width: size.width, height: size.height },
        hasTouch: size.phone,
        isMobile: size.phone,
        colorScheme: mode.name,
      });

      test("the not-to-scale triangle: before and after", async ({ page }) => {
        await open(page, "triangle-traced", mode.night, 1);
        await page.screenshot({ path: `${OUT}/triangle-before-${size.name}-${mode.name}.png` });

        await open(page, "triangle", mode.night, 1);
        const figure = page.locator("[data-ink-figure]");
        await figure.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${OUT}/triangle-after-${size.name}-${mode.name}.png` });
        const m = await measure(page);
        expect(m.figures[0].fontPx, "label text on screen, px").toBeGreaterThanOrEqual(12);
        expect(m.labels.map((l) => l.text).sort()).toEqual(
          ["2", "30", "P", "Q", "R", "S", "T", "√13"].sort()
        );
        for (const a of m.labels)
          for (const b of m.labels)
            if (a !== b) expect(overlaps(a, b), `"${a.text}" and "${b.text}" overlap`).toBe(false);
        expect(m.scrollWidth, "no sideways scroll").toBeLessThanOrEqual(m.viewport.width);
      });

      test("two histograms: before and after", async ({ page }) => {
        await open(page, "histograms", mode.night, 2);
        await page.screenshot({ path: `${OUT}/histograms-after-${size.name}-${mode.name}.png` });
        const m = await measure(page);
        const [a, b] = m.figures;
        for (const f of m.figures) {
          expect(f.fontPx, "axis text on screen, px").toBeGreaterThanOrEqual(12);
          expect(f.left).toBeGreaterThanOrEqual(0);
          expect(f.right).toBeLessThanOrEqual(m.viewport.width);
        }
        expect(m.scrollWidth, "no sideways scroll").toBeLessThanOrEqual(m.viewport.width);
        if (size.phone) {
          // stacked, each one fully on screen when scrolled to
          expect(b.top).toBeGreaterThanOrEqual(a.bottom - 1);
          for (const f of m.figures)
            expect(f.bottom - f.top).toBeLessThanOrEqual(m.viewport.height);
        } else {
          // side by side, both in the window at once
          expect(Math.abs(a.top - b.top), "on one row").toBeLessThanOrEqual(2);
          expect(b.left).toBeGreaterThanOrEqual(a.right);
          for (const f of m.figures) {
            expect(f.top).toBeGreaterThanOrEqual(0);
            expect(f.bottom).toBeLessThanOrEqual(m.viewport.height);
          }
        }

        await page.addStyleTag({ content: ONE_COLUMN });
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${OUT}/histograms-before-${size.name}-${mode.name}.png` });
      });

      test("two tables: side by side where both fit, whole either way", async ({ page }) => {
        await open(page, "tables", mode.night, 0);
        const tables = page.locator('[data-figure-stack="tables"] > figure');
        await expect(tables).toHaveCount(2, { timeout: 30_000 });
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${OUT}/tables-${size.name}-${mode.name}.png` });
        const [a, b] = await tables.evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            const scroll = el.querySelector('[role="region"]')!;
            return {
              top: r.top,
              left: r.left,
              right: r.right,
              bottom: r.bottom,
              cut: scroll.scrollWidth - scroll.clientWidth,
            };
          })
        );
        for (const t of [a, b]) {
          expect(t.cut, "no column hidden").toBeLessThanOrEqual(1);
          expect(t.left).toBeGreaterThanOrEqual(0);
          expect(t.right).toBeLessThanOrEqual(size.width);
        }
        if (size.phone) expect(b.top).toBeGreaterThanOrEqual(a.bottom);
        else {
          expect(Math.abs(a.top - b.top), "on one row").toBeLessThanOrEqual(2);
          expect(b.left).toBeGreaterThanOrEqual(a.right);
        }
      });
    });
  }
}
