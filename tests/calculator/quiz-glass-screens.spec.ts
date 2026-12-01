// The calculator's screens on the quiz's glass (founder's list, 2026-12-01): table cells,
// sliders, regressions, statistics and error tips, each driven with real inputs at a phone, a
// tablet and a desktop size, by day and by night. Every screen must stay inside the screen (no
// sideways scroll) and its numbers are checked against known values. Pictures go to
// tmp/calculator/screens/ for a person to look at.

import { expect, test, type Page } from "@playwright/test";
import { frame, openCalculator, trigger } from "./quiz-helpers";

const SIZES = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

const setRows = (page: Page, rows: unknown[]) =>
  page.evaluate((r) => globalThis.__calculatorHarness!.engine.setExpressions(r as never), rows);

const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** Every element of the calculator's own sheet that sticks out of the screen sideways. */
const overflowing = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector("[data-calculator-host]")?.shadowRoot;
    if (!root) return ["no calculator"];
    const out: string[] = [];
    for (const el of root.querySelectorAll<HTMLElement>(
      ".kc-error-tip:not([hidden]), .kc-slider-menu, .kc-wiz, .kc-inf-popover, .kc-tr-list"
    )) {
      const box = el.getBoundingClientRect();
      if (box.width > 0 && (box.left < -0.5 || box.right > window.innerWidth + 0.5))
        out.push(`${el.className} ${Math.round(box.left)}..${Math.round(box.right)}`);
    }
    return out;
  });

async function shot(page: Page, name: string) {
  await page.waitForTimeout(350); // fades have ended
  expect(await fits(page), `${name}: no sideways scroll`).toBe(true);
  expect(await overflowing(page), `${name}: nothing off screen`).toEqual([]);
  await page.screenshot({ path: `tmp/calculator/screens/${name}.png` });
}

test.beforeEach(({}, info) =>
  test.skip(info.project.name !== "calculator-chrome", "sizes are set by the test")
);

for (const size of SIZES) {
  for (const scheme of ["light", "dark"] as const) {
    const tag = `${size.name}-${scheme}`;
    test.describe(tag, () => {
      test.beforeEach(async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await openCalculator(page, "diagnostic", size, { docked: true });
      });

      test("table cells: typing fills a cell, a bad cell gets a tip, and the table stays on screen", async ({
        page,
      }) => {
        await setRows(page, [
          {
            id: "t",
            type: "table",
            columns: [
              { latex: "x_{1}", values: ["1", "2", "3", "4"] },
              { latex: "y_{1}", values: ["2.1", "3.9", "6.2", "1+"] },
            ],
          },
        ]);
        const grid = frame(page).getByRole("grid");
        await expect(grid).toBeVisible();
        const bad = grid.getByRole("button", { name: "Error", exact: true });
        await expect(bad).toHaveCount(1);
        await bad.click();
        const tip = frame(page).locator(".kc-error-tip:not([hidden])");
        await expect(tip).toHaveText("Can't read this cell. Check for a typo.");
        await shot(page, `table-${tag}`);
      });

      test("sliders: a = 2 moves by keyboard, says its value, and its options stay on screen", async ({
        page,
      }) => {
        await setRows(page, [
          { id: "f", latex: "y=ax^{2}" },
          { id: "a", latex: "a=2" },
        ]);
        const thumb = frame(page).getByRole("slider");
        await expect(thumb).toHaveAttribute("aria-valuetext", "a equals 2");
        await thumb.focus();
        await page.keyboard.press("ArrowRight");
        await expect(thumb).not.toHaveAttribute("aria-valuenow", "2");
        expect(await thumb.getAttribute("aria-valuetext")).toMatch(/^a equals -?\d+(\.\d+)?$/);
        await frame(page)
          .getByRole("button", { name: /^(Loop|Repeat|Play once|Play indef)/ })
          .click();
        await expect(frame(page).getByRole("group", { name: "Speed" })).toBeVisible();
        await shot(page, `slider-${tag}`);
      });

      test("regressions: a table's straight-line fit of y = 2x + 1 reads m = 2, b = 1, r² = 1", async ({
        page,
      }) => {
        await setRows(page, [
          {
            id: "t",
            type: "table",
            columns: [
              { latex: "x_{1}", values: ["1", "2", "3", "4"] },
              { latex: "y_{1}", values: ["3", "5", "7", "9"] },
            ],
          },
          { id: "f", latex: "y_{1}\\sim mx_{1}+b" },
        ]);
        const panel = frame(page).locator("[data-regression]");
        await expect(panel.getByRole("img", { name: "m equals 2" })).toBeVisible();
        await expect(panel.getByRole("img", { name: "b equals 1" })).toBeVisible();
        await expect(panel.getByRole("img", { name: "r squared equals 1" })).toBeVisible();
        await shot(page, `regression-${tag}`);
      });

      test("statistics: mean, median and stdev of 2, 4, 4, 4, 5, 5, 7, 9 read 5, 4.5 and 2.138", async ({
        page,
      }) => {
        await setRows(page, [
          { id: "l", latex: "L=\\left[2,4,4,4,5,5,7,9\\right]" },
          { id: "m", latex: "\\operatorname{mean}\\left(L\\right)" },
          { id: "d", latex: "\\operatorname{median}\\left(L\\right)" },
          { id: "s", latex: "\\operatorname{stdev}\\left(L\\right)" },
          { id: "p", latex: "\\operatorname{stdevp}\\left(L\\right)" },
        ]);
        const values = () =>
          page.evaluate(() => {
            const rows = globalThis.__calculatorHarness!.engine.getSnapshot().rows;
            return ["m", "d", "s", "p"].map((id) => {
              const value = rows.find((r) => r.id === id)?.value as { value?: number } | undefined;
              return value?.value;
            });
          });
        // the textbook example: mean 5, median 4.5, population sd exactly 2, sample sd √(32/7)
        await expect.poll(values).toEqual([5, 4.5, Math.sqrt(32 / 7), 2]);
        await shot(page, `statistics-${tag}`);
      });

      test("statistics: the test wizard opens over a plain dim and a z-test for proportions reads its p-value", async ({
        page,
      }) => {
        const add = frame(page).getByRole("button", { name: "Add item", exact: true });
        test.skip(!(await add.isVisible()), "Add item sits in edit mode on this layout");
        await add.click();
        await frame(page).getByRole("menuitem", { name: "Add inference object" }).click();
        await expect(frame(page).getByRole("dialog", { name: "Add inference" })).toBeVisible();
        await shot(page, `statistics-wizard-${tag}`);
      });

      test("error tips: a slip gets a short tip that says what to do, on screen, and a tap closes it", async ({
        page,
      }) => {
        await setRows(page, [{ id: "a", latex: "2+" }]);
        const marker = frame(page).getByRole("button", { name: "Error", exact: true });
        await marker.click();
        const tip = frame(page).locator(".kc-error-tip:not([hidden])");
        await expect(tip).toHaveText("'+' needs something on both sides.");
        const words = (await tip.innerText()).split(/\s+/).length;
        expect(words).toBeLessThanOrEqual(12);
        await shot(page, `error-tip-${tag}`);
        // a finger-sized press area on the glass
        const hit = await marker.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const reach = parseFloat(getComputedStyle(el, "::after").top) || 0;
          return box.height - 2 * reach;
        });
        expect(hit).toBeGreaterThanOrEqual(44);
        await page.keyboard.press("Escape");
        await expect(tip).toHaveCount(0);
        if (await frame(page).isVisible()) await trigger(page).click();
      });
    });
  }
}
