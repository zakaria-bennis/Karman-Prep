// Pictures and measurements of the keypad, for a person to compare before and after a change
// to its size (founder, 2026-12-09: bigger keys on a phone). On the calculator's own test page
// (the real calculator and its real layout, no question on screen): as a touch phone, in the box
// the quiz gives the calculator on a 390 x 844 and a 320 x 568 screen (the screen less 8 px at
// the sides and bottom and 72 px at the top: 374 x 764 and 304 x 488), the 123 page and the
// letters page; and at 900 px with a mouse, the tray that must never change.
// Everything goes to calculator-screens/, with measurements.json beside the pictures: the key,
// the row, the tray, the list's toolbar and the focused row, and from those the tallest key that
// still leaves the focused row whole above the keypad (L-14). GitHub's calculator-screens job
// uploads the folder. Nothing here is retried: every wait is on a real signal.

import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { KEY_HEIGHT, PHONE_KEY_HEIGHT, trayHeight } from "./keypad-size";
import { enc, keypadOpen, openShell, rowField } from "./shell-helpers";

const OUT = "calculator-screens";
const measurements: Record<string, unknown> = {};

test.describe.configure({ mode: "serial", retries: 0 });
test.beforeEach(({}, info) =>
  test.skip(info.project.name !== "calculator-chrome", "sizes and touch are set by the test")
);
test.afterAll(() => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/measurements.json`, `${JSON.stringify(measurements, null, 2)}\n`);
});

/** The boxes that the keypad's height decides, in CSS px. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector("[data-calculator-host]")?.shadowRoot ?? document;
    const app =
      root.querySelector<HTMLElement>(".kc-app") ??
      [...document.querySelectorAll<HTMLElement>("*")]
        .map((el) => el.shadowRoot?.querySelector<HTMLElement>(".kc-app"))
        .find((el) => el != null)!;
    const box = (el: Element | null | undefined) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const round = (n: number) => Math.round(n * 100) / 100;
      return { x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height) };
    };
    const key = (name: string) => box(app.querySelector(`.kc-key[aria-label="${name}"]`));
    const active = (app.getRootNode() as ShadowRoot | Document).activeElement;
    return {
      screen: { width: innerWidth, height: innerHeight },
      phone: app.getAttribute("data-compact-touch") === "true",
      calculator: box(app),
      graph: box(app.querySelector(".kc-graph-region")),
      list: box(app.querySelector(".kc-list-region")),
      toolbar: box(app.querySelector(".kc-list-toolbar")),
      listBody: box(app.querySelector(".kc-list-body")),
      focusedRow: box(active?.closest("[data-row-id]")),
      tray: box(app.querySelector(".kc-keypad")),
      keyRow: box(app.querySelector(".kc-keypad-row")),
      key7: key("7"),
      key4: key("4"),
      sidewaysScroll: document.documentElement.scrollWidth > innerWidth,
    };
  });

type Measured = Awaited<ReturnType<typeof measure>>;

/**
 * Upright on a phone the list is 58% of the calculator less the tray (styles/base.css), and the
 * tray is 4 rows of (key + 4) plus 9. The focused row is whole while the list holds its toolbar
 * and that row, so the tallest key is the largest k with 0.58 H - (4 (k + 4) + 9) >= toolbar + row.
 */
function tallestKey(m: Measured): number | null {
  if (!m.calculator || !m.toolbar || !m.focusedRow) return null;
  const room = 0.58 * m.calculator.height - m.toolbar.height - m.focusedRow.height;
  return Math.floor((room - 9) / 4 - 4);
}

const openKeypad = (page: Page) =>
  page.evaluate(() => globalThis.__calculatorHarness!.engine.updateSettings({ keypad: true }));

/** The tray's height eases for 300 ms: wait until two readings agree. */
async function settled(page: Page) {
  const keypad = page.locator("#calc").getByRole("region", { name: "Keypad" });
  await expect(keypad.getByRole("button", { name: "7", exact: true })).toBeVisible();
  let last = -1;
  await expect
    .poll(async () => {
      const now = (await keypad.boundingBox())!.height;
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
  return keypad;
}

for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const) {
  const size = `${width}x${height}`;
  test.describe(`phone ${size}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`the 123 page and the letters page on a ${size} touch phone`, async ({ page }) => {
      const rows = ["y=x", "y=2x", "y=3x"];
      await openShell(page, `?rows=${enc(rows)}&w=${width - 16}&h=${height - 80}`);
      await openKeypad(page);
      await rowField(page, "3").tap(); // a touch puts the last row in hand
      await expect.poll(() => keypadOpen(page)).toBe(true);
      const keypad = await settled(page);

      const m = await measure(page);
      measurements[`phone-${size}`] = {
        ...m,
        tallestKeyThatKeepsTheFocusedRowWhole: tallestKey(m),
      };
      expect(m.phone).toBe(true);
      expect(m.sidewaysScroll).toBe(false);
      expect(m.calculator).toMatchObject({ width: width - 16, height: height - 80 });
      expect(m.key7!.height).toBe(PHONE_KEY_HEIGHT);
      expect(m.keyRow!.height).toBe(PHONE_KEY_HEIGHT + 4);
      expect(m.tray!.height).toBe(trayHeight(PHONE_KEY_HEIGHT));
      expect(m.key4!.y - (m.key7!.y + m.key7!.height)).toBe(4);
      // L-14: the focused row is whole, under the toolbar and above the keypad
      expect(m.focusedRow).not.toBeNull();
      expect(m.focusedRow!.y).toBeGreaterThanOrEqual(m.toolbar!.y + m.toolbar!.height - 0.5);
      expect(m.focusedRow!.y + m.focusedRow!.height).toBeLessThanOrEqual(m.tray!.y + 0.5);
      await page.screenshot({ path: `${OUT}/phone-${size}-123.png` });

      await keypad.getByRole("button", { name: "ABC", exact: true }).tap();
      await expect(keypad.getByRole("button", { name: "q", exact: true })).toBeVisible();
      const q = (await keypad.getByRole("button", { name: "q", exact: true }).boundingBox())!;
      expect(q.height).toBe(PHONE_KEY_HEIGHT);
      await page.screenshot({ path: `${OUT}/phone-${size}-letters.png` });
    });
  });
}

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the 123 page at 900 px with a mouse: the tray that does not change", async ({ page }) => {
    await openShell(page, `?rows=${enc(["y=x"])}&w=900&h=700`);
    await openKeypad(page);
    await expect.poll(() => keypadOpen(page)).toBe(true);
    await settled(page);
    const m = await measure(page);
    measurements["desktop-900-fine"] = m;
    expect(m.phone).toBe(false);
    expect(m.key7!.height).toBe(KEY_HEIGHT);
    expect(m.tray!.height).toBe(trayHeight(KEY_HEIGHT));
    await page.screenshot({ path: `${OUT}/desktop-900-fine-123.png` });
  });
});
