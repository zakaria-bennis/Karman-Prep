// Pictures and measurements of the keypad (founder, 2026-12-09: taller keys on a phone, 49 px
// with rows 54 px apart, the size he measured on his own 440 x 956 phone). On the calculator's
// own test page (the real calculator and its real layout, no question on screen): as a touch
// phone, in the box the quiz gives the calculator (the screen less 8 px at the sides and bottom
// and 72 px at the top), on a 440 x 956, a 390 x 844, a 375 x 667 and a 320 x 568 screen, the
// 123 page and the letters page; then the same two pages with the keys forced back to 36 px, as
// the "before"; and at 900 px with a mouse, the tray that must never change.
// Everything goes to calculator-screens/, with measurements.json beside the pictures. GitHub's
// calculator-screens job uploads the folder. Nothing here is retried: every wait is on a real
// signal.

import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { KEYPAD, PHONE_KEYPAD, type KeypadSize } from "./keypad-size";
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
      phoneKeys: app.getAttribute("data-phone-keys"),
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
}

const openKeypad = (page: Page) =>
  page.evaluate(() => globalThis.__calculatorHarness!.engine.updateSettings({ keypad: true }));

/** The tray's height eases for 300 ms: wait until two readings agree. */
async function settled(page: Page, key = "7") {
  const keypad = page.locator("#calc").getByRole("region", { name: "Keypad" });
  await expect(keypad.getByRole("button", { name: key, exact: true })).toBeVisible();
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

// [screen, the keypad it gets]. 320 x 568 leaves the calculator 488 px: even 44 px keys would
// push the focused row under the keypad there, so it keeps the usual keys.
for (const [width, height, size] of [
  [440, 956, PHONE_KEYPAD],
  [390, 844, PHONE_KEYPAD],
  [375, 667, PHONE_KEYPAD],
  [320, 568, KEYPAD],
] as const) {
  const at = `${width}x${height}`;
  test.describe(`phone ${at}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`K-6, L-14 a ${at} touch phone: ${size.key} px keys ${size.pitch} px apart, the focused row whole above them`, async ({
      page,
    }) => {
      const rows = ["y=x", "y=2x", "y=3x"];
      await openShell(page, `?rows=${enc(rows)}&w=${width - 16}&h=${height - 80}`);
      await openKeypad(page);
      await rowField(page, "3").tap(); // a touch puts the last row in hand
      await expect.poll(() => keypadOpen(page)).toBe(true);
      const keypad = await settled(page);

      const m = await measure(page);
      measurements[`phone-${at}`] = { ...m, tallestKeyThatKeepsTheFocusedRowWhole: tallestKey(m) };
      expect(m.phone).toBe(true);
      expect(m.phoneKeys).toBe(size === PHONE_KEYPAD ? String(size.key) : null);
      expect(m.sidewaysScroll).toBe(false);
      expect(m.calculator).toMatchObject({ width: width - 16, height: height - 80 });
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
        app.removeAttribute("data-phone-keys");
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
