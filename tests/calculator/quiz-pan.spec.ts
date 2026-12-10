// G-5 inside the quiz: a press on blank graph paper and a drag pans the view, with a mouse on a
// desktop (the calculator docked beside the question) and with a finger on a phone and a tablet
// (the calculator full screen). Founder, 2026-12-09: he could not pan during an exam. The graph's
// own page (graph.spec.ts) has tested the drag since phase 1; nothing tested it inside the quiz's
// shell, with its guard, its pen and highlighter layers and its glass around the calculator.
// Chromium is the only browser here that sends a real finger; what Safari on an iPhone does on top
// (its own scroll, loupe and zoom gestures, capturing the finger to the surface first) is covered
// by the touch checks below and by the unit tests in GraphPanel.test.tsx.

import { expect, test, type Page } from "@playwright/test";
import { frame, openCalculator, rowItem, trigger } from "./quiz-helpers";

const layers = (page: Page) => page.locator("[data-calculator-host] [data-graph-layers]");
const view = (page: Page) =>
  page.evaluate(() => globalThis.__calculatorHarness!.engine.getSnapshot().view!);

/** Where the view should be after the paper is dragged by (dx, dy) px. */
function panned(v: Awaited<ReturnType<typeof view>>, dx: number, dy: number) {
  const { left, right, bottom, top } = v.viewport;
  const x = (dx / v.size.width) * (right - left);
  const y = (dy / v.size.height) * (top - bottom);
  return { left: left - x, right: right - x, bottom: bottom + y, top: top + y };
}

test.describe.configure({ retries: 0 });

/** The founder's words were "tap and hold and pan": a press held this long before it moves. */
const HOLD_MS = 500;

async function expectPanned(page: Page, want: ReturnType<typeof panned>) {
  await expect
    .poll(async () => {
      const { viewport: now } = await view(page);
      return (["left", "right", "bottom", "top"] as const).every(
        (side) => Math.abs(now[side] - want[side]) < 0.05
      );
    })
    .toBe(true);
}

test("G-5 in the quiz a mouse press and drag on blank paper pans the docked graph", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "calculator-chrome", "a desktop mouse");
  await openCalculator(page, "diagnostic", { width: 1280, height: 800 }, { docked: true });
  const box = (await layers(page).boundingBox())!;
  const before = await view(page);
  // a quarter in from the top left: away from both axes, and no curve is drawn
  const [x, y] = [box.x + box.width / 4, box.y + box.height / 4];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 30, { steps: 6 });
  await page.mouse.move(x + 120, y + 60, { steps: 6 });
  await expectPanned(page, panned(before, 120, 60)); // it follows while the button is down
  await page.mouse.up();
  await expectPanned(page, panned(before, 120, 60));
  // and again from where it is: the first drag did not leave the graph stuck
  const again = await view(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 80, y + 40, { steps: 8 });
  await page.mouse.up();
  await expectPanned(page, panned(again, -80, 40));
  // a press held still for half a second, then dragged
  const held = await view(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  await page.mouse.move(x + 90, y - 45, { steps: 9 });
  await expectPanned(page, panned(held, 90, -45));
  await page.mouse.up();
  await expectPanned(page, panned(held, 90, -45));
});

for (const [name, width, height] of [
  ["a phone", 390, 844],
  ["a tablet", 820, 1180],
] as const) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`G-5 in the quiz a finger's press and drag on blank paper pans the graph on ${name}`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== "calculator-chrome", "touch is sent through Chromium");
      await page.goto("/?flow=diagnostic");
      await trigger(page).tap();
      await expect(rowItem(page)).toBeVisible({ timeout: 20_000 }); // the first open loads it
      await expect(frame(page)).not.toHaveAttribute("data-entering");
      const box = (await layers(page).boundingBox())!;
      const before = await view(page);
      const [x, y] = [Math.round(box.x + box.width / 4), Math.round(box.y + box.height / 4)];
      const cdp = await page.context().newCDPSession(page);
      const touch = (type: string, at: [number, number] | null) =>
        cdp.send("Input.dispatchTouchEvent", {
          type: type as "touchStart",
          touchPoints: at === null ? [] : [{ x: at[0], y: at[1], id: 1 }],
        });
      // Every touch on the paper reaches the page cancelled, so Safari's own gestures (a scroll,
      // the long-press loupe, a double-tap zoom) can never take the finger off the graph.
      await page.evaluate(() => {
        const seen = new Set<string>();
        (window as unknown as { __touches: Set<string> }).__touches = seen;
        for (const type of ["touchstart", "touchmove"])
          window.addEventListener(type, (e) => seen.add(`${type} ${e.defaultPrevented}`));
      });
      await touch("touchStart", [x, y]);
      for (let step = 1; step <= 8; step++) await touch("touchMove", [x + step * 10, y + step * 5]);
      await expectPanned(page, panned(before, 80, 40));
      const touches = await page.evaluate(() => [
        ...(window as unknown as { __touches: Set<string> }).__touches,
      ]);
      expect(touches.sort()).toEqual(["touchmove true", "touchstart true"]);
      await touch("touchEnd", null);
      await expectPanned(page, panned(before, 80, 40));
      // a finger held still for half a second, then dragged
      const held = await view(page);
      await touch("touchStart", [x, y]);
      await page.waitForTimeout(HOLD_MS);
      for (let step = 1; step <= 8; step++) await touch("touchMove", [x - step * 10, y + step * 5]);
      await expectPanned(page, panned(held, -80, 40));
      await touch("touchEnd", null);
      await expectPanned(page, panned(held, -80, 40));
    });
  });
}
