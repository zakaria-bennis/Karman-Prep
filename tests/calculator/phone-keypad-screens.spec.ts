// Pictures and measurements of the keypad (founder, 2026-12-09: taller keys on a phone, 49 px
// with rows 54 px apart, the size he measured on his own 440 x 956 phone). On the calculator's
// own test page (the real calculator and its real layout, no question on screen): as a touch
// phone, in the box the quiz gives the calculator. Measured in the quiz on 2026-12-09, that is
// the page less 8 px at the sides and bottom and 65 px at the top (a 57 px bar and 8 px).
// - Whole screens (440 x 956, 390 x 844, 375 x 667, 320 x 568): the 123 page and the letters
//   page, then the same two with the keys forced back to 36 px, as the "before".
// - The page Safari or Chrome gives with its bars showing (SAFARI below): the 123 page, to see
//   which phones get 49, a shorter key, or the usual 36 in real use.
// - At 900 px with a mouse: the tray that must never change.
// Everything goes to calculator-screens/, with measurements.json beside the pictures. GitHub's
// calculator-screens job uploads the folder. Nothing here is retried: every wait is on a real
// signal.

import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { KEYPAD, PHONE_KEYPAD, phoneKeypad, type KeypadSize } from "./keypad-size";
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
      phoneKeys: app.getAttribute("data-tall-keys"),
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
      key0: key("0"),
      sidewaysScroll: document.documentElement.scrollWidth > innerWidth,
    };
  });

type Measured = Awaited<ReturnType<typeof measure>>;

/**
 * Upright on a phone the list is 58% of the calculator less the tray (styles/base.css), and a
 * phone's tray is 4 keys plus 32. The focused row is whole while the list holds its toolbar and
 * that row, so the tallest key is the largest k with 0.58 H - (4 k + 32) >= toolbar + row.
 */
function tallestKey(m: Measured): number | null {
  if (!m.calculator || !m.toolbar || !m.focusedRow) return null;
  const room = 0.58 * m.calculator.height - m.toolbar.height - m.focusedRow.height;
  return Math.floor((room - 32) / 4);
}

/** The keypad is exactly `size`: key, row pitch, the room above and below, and the tray. */
function expectKeypad(m: Measured, size: KeypadSize, at: string) {
  expect(m.key7!.height, `key at ${at}`).toBe(size.key);
  expect(m.key4!.y - m.key7!.y, `row pitch at ${at}`).toBe(size.pitch);
  expect(m.key7!.y - m.tray!.y - 1, `room above the keys at ${at}`).toBe(size.space);
  expect(m.tray!.y + m.tray!.height - (m.key0!.y + m.key0!.height), `room below at ${at}`).toBe(
    size.space
  );
  expect(m.tray!.height, `tray at ${at}`).toBe(size.tray);
  expect(m.tray!.y + m.tray!.height, `the whole tray shows at ${at}`).toBeLessThanOrEqual(
    m.calculator!.y + m.calculator!.height + 0.5
  );
}

const openKeypad = (page: Page) =>
  page.evaluate(() => globalThis.__calculatorHarness!.engine.updateSettings({ keypad: true }));

/** The tray's height eases for 300 ms, and over the graph (a tablet) it slides up: wait until two
 *  readings of its place and height agree. */
async function settled(page: Page, key = "7") {
  const keypad = page.locator("#calc").getByRole("region", { name: "Keypad" });
  await expect(keypad.getByRole("button", { name: key, exact: true })).toBeVisible();
  let last = "";
  await expect
    .poll(async () => {
      const { y, height } = (await keypad.boundingBox())!;
      const now = `${y} ${height}`;
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
  return keypad;
}

/** What the quiz takes from the page's height: its 57 px top bar, 8 px under it, 8 px below. */
const QUIZ_TAKES = 73;

// [screen, the keypad it gets]. 320 x 568 leaves the calculator 495 px: it gets 44 px keys
// and its graph gives up the room (founder, 2026-12-16).
for (const [width, height, size] of [
  [440, 956, PHONE_KEYPAD],
  [390, 844, PHONE_KEYPAD],
  [375, 667, PHONE_KEYPAD],
  [320, 568, phoneKeypad(44)],
] as const) {
  const at = `${width}x${height}`;
  test.describe(`phone ${at}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`K-6, L-14 a ${at} touch phone: ${size.key} px keys ${size.pitch} px apart, the focused row whole above them`, async ({
      page,
    }) => {
      const rows = ["y=x", "y=2x", "y=3x"];
      await openShell(page, `?rows=${enc(rows)}&w=${width - 16}&h=${height - QUIZ_TAKES}`);
      await openKeypad(page);
      await rowField(page, "3").tap(); // a touch puts the last row in hand
      await expect.poll(() => keypadOpen(page)).toBe(true);
      const keypad = await settled(page);

      const m = await measure(page);
      measurements[`phone-${at}`] = { ...m, tallestKeyThatKeepsTheFocusedRowWhole: tallestKey(m) };
      expect(m.phone).toBe(true);
      expect(m.phoneKeys).toBe(String(size.key));
      expect(m.sidewaysScroll).toBe(false);
      expect(m.calculator).toMatchObject({ width: width - 16, height: height - QUIZ_TAKES });
      expectKeypad(m, size, at);
      // L-14: the focused row is whole, under the toolbar and above the keypad
      expect(m.focusedRow).not.toBeNull();
      expect(m.focusedRow!.y).toBeGreaterThanOrEqual(m.toolbar!.y + m.toolbar!.height - 0.5);
      expect(m.focusedRow!.y + m.focusedRow!.height).toBeLessThanOrEqual(m.tray!.y + 0.5);
      await page.screenshot({ path: `${OUT}/phone-${at}-123.png` });

      await keypad.getByRole("button", { name: "ABC", exact: true }).tap();
      await expect(keypad.getByRole("button", { name: "q", exact: true })).toBeVisible();
      const q = (await keypad.getByRole("button", { name: "q", exact: true }).boundingBox())!;
      expect(q.height).toBe(size.key);
      await page.screenshot({ path: `${OUT}/phone-${at}-letters.png` });

      // The "before": the same page with the phone's key height taken off, so 36 px keys.
      await page.evaluate(() => {
        const app = document
          .querySelector("#calc")!
          .shadowRoot!.querySelector<HTMLElement>(".kc-app")!;
        app.removeAttribute("data-tall-keys");
        app.style.removeProperty("--kc-key-h");
      });
      await settled(page, "q");
      expect((await keypad.boundingBox())!.height).toBe(KEYPAD.tray);
      await page.screenshot({ path: `${OUT}/before-${at}-letters.png` });
      await keypad.getByRole("button", { name: "Toggle Numbers" }).tap();
      await expect(keypad.getByRole("button", { name: "7", exact: true })).toBeVisible();
      expect((await keypad.boundingBox())!.height).toBe(KEYPAD.tray);
      await page.screenshot({ path: `${OUT}/before-${at}-123.png` });
    });
  });
}

// A tablet, held either way: a finger gets the phone's tall keys there too (founder, 2026-12-16).
for (const [width, height] of [
  [820, 1180],
  [1180, 820],
] as const) {
  const at = `${width}x${height}`;
  test.describe(`tablet ${at}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`K-6 a ${at} tablet: 49 px keys, the focused row whole above them`, async ({ page }) => {
      await openShell(
        page,
        `?rows=${enc(["y=x", "y=2x"])}&w=${width - 16}&h=${height - QUIZ_TAKES}`
      );
      await openKeypad(page);
      await rowField(page, "2").tap();
      await expect.poll(() => keypadOpen(page)).toBe(true);
      await settled(page);
      const m = await measure(page);
      measurements[`tablet-${at}`] = m;
      expect(m.phone).toBe(false);
      expect(m.phoneKeys).toBe("49");
      expect(m.sidewaysScroll).toBe(false);
      expectKeypad(m, PHONE_KEYPAD, at);
      expect(m.focusedRow!.y + m.focusedRow!.height).toBeLessThanOrEqual(m.tray!.y + 0.5);
      await page.screenshot({ path: `${OUT}/tablet-${at}-123.png` });
    });
  });
}

// The page with the browser's bars showing: [phones, page, the keypad it gets]. Sizes are the
// test tool's own device list (Playwright's), except the last, which that list does not have
// with bars: an estimate.
const SAFARI = [
  ["iPhone 12, 13, 14", 390, 664, PHONE_KEYPAD],
  ["iPhone 15", 393, 659, PHONE_KEYPAD],
  ["iPhone 14 and 15 Pro Max", 430, 740, PHONE_KEYPAD],
  ["Pixel 7", 412, 839, PHONE_KEYPAD],
  ["iPhone 12 and 13 Mini", 375, 629, phoneKeypad(46)],
  ["iPhone SE and iPhone 8 (estimate)", 375, 553, phoneKeypad(44)],
] as const;
for (const [phones, width, height, size] of SAFARI) {
  const at = `${width}x${height}`;
  test.describe(`bars showing ${at}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`K-6, L-14 a ${at} page with the browser's bars (${phones}): ${size.key} px keys, the focused row whole above them`, async ({
      page,
    }) => {
      await openShell(
        page,
        `?rows=${enc(["y=x", "y=2x", "y=3x"])}&w=${width - 16}&h=${height - QUIZ_TAKES}`
      );
      await openKeypad(page);
      await rowField(page, "3").tap();
      await expect.poll(() => keypadOpen(page)).toBe(true);
      await settled(page);
      const m = await measure(page);
      measurements[`bars-${at}`] = {
        phones,
        ...m,
        tallestKeyThatKeepsTheFocusedRowWhole: tallestKey(m),
      };
      expect(m.phone).toBe(true);
      expect(m.phoneKeys).toBe(String(size.key));
      expect(m.sidewaysScroll).toBe(false);
      expectKeypad(m, size, at);
      expect(m.focusedRow).not.toBeNull();
      expect(m.focusedRow!.y).toBeGreaterThanOrEqual(m.toolbar!.y + m.toolbar!.height - 0.5);
      expect(m.focusedRow!.y + m.focusedRow!.height).toBeLessThanOrEqual(m.tray!.y + 0.5);
      await page.screenshot({ path: `${OUT}/bars-${at}-123.png` });
    });
  });
}

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("K-1 the 123 page at 900 px with a mouse: 36 px keys, the tray that does not change", async ({
    page,
  }) => {
    await openShell(page, `?rows=${enc(["y=x"])}&w=900&h=700`);
    await openKeypad(page);
    await expect.poll(() => keypadOpen(page)).toBe(true);
    await settled(page);
    const m = await measure(page);
    measurements["desktop-900-fine"] = m;
    expect(m.phone).toBe(false);
    expect(m.phoneKeys).toBeNull();
    expectKeypad(m, KEYPAD, "900 with a mouse");
    await page.screenshot({ path: `${OUT}/desktop-900-fine-123.png` });
  });
});
