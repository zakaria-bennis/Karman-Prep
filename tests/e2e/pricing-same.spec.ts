import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// The Pricing page's cards became the "Every plan" slide-over (founder, 2026-12-09): the cards moved
// into their own component and style sheets, and the site's colors they use moved into one place. That
// must change nothing a visitor sees on /pricing and /billing. This reads every element of the plans
// (its box and its computed styles, its ::before and ::after too), night and day, on a laptop and a
// phone, on both sides of the switch, and compares them with what the same reading gave on main before
// the move. Only a fingerprint of each reading is kept (tests/e2e/fixtures/pricing-same.json: the
// number of elements and a SHA-256 of the whole reading, from main before the move). The full readings
// and pictures go to pricing-same/ (the `pricing-same-<part>` artifacts of the E2E workflow): when a
// fingerprint differs, compare that reading with the same file from an E2E run on main.
//
// The wrapper the cards now sit in (.pz-plans) is left out of the paths: it draws nothing on these
// pages (display: contents), so its children are counted as the page's own.
//
// Every motion is settled before a reading (settle below): one-off ones played to their end, looping
// ones held at their start. A reading taken while the cards drop in depends on the clock, not the page.

test.describe.configure({ retries: 0 });
test.setTimeout(60_000);

const OUT = "pricing-same";
const SAVED = "tests/e2e/fixtures/pricing-same.json";

const SIZES = [
  { width: 1440, height: 900, name: "laptop" },
  { width: 390, height: 844, name: "phone" },
] as const;
const MODES = ["dark", "light"] as const;
/** Plays every one-off animation and transition to its end and holds every looping one at its start.
 *  Those tied to the scroll (a scroll timeline) follow the scroll position, which is fixed already. */
async function settle(page: Page) {
  return page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (!(a.timeline instanceof DocumentTimeline)) continue;
      const end = a.effect?.getComputedTiming().endTime;
      if (typeof end === "number" && Number.isFinite(end)) a.finish();
      else {
        a.pause();
        a.currentTime = 0;
      }
    }
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
}

const PAGES = [
  { path: "/pricing", name: "pricing", as: null },
  // a parent: /billing sends a student on to Settings
  { path: "/billing", name: "billing", as: "dev_seed_parent" },
] as const;

const PROPS = [
  "display",
  "position",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "color",
  "background-color",
  "background-image",
  "box-shadow",
  "border-top-left-radius",
  "border-top-width",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "line-height",
  "letter-spacing",
  "text-align",
  "text-decoration-line",
  "text-transform",
  "white-space",
  "opacity",
  "visibility",
  "transform",
  "translate",
  "rotate",
  "scale",
  "filter",
  "backdrop-filter",
  "outline-style",
  "fill",
  "stroke",
  "stroke-width",
  "grid-template-columns",
  "row-gap",
  "column-gap",
  "justify-items",
  "align-items",
  "z-index",
  "overflow-x",
  "overflow-y",
  "cursor",
  "list-style-type",
  "animation-name",
  "content",
];

type Reading = Record<string, Record<string, string>>;

/** Every element under the Pricing section: its box (from the section's corner) and its styles. */
async function read(page: Page): Promise<Reading> {
  return page.evaluate((props) => {
    const root = document.querySelector<HTMLElement>("section.pz");
    if (!root) throw new Error("no Pricing section");
    const at = root.getBoundingClientRect();
    const out: Record<string, Record<string, string>> = {};
    // next/font names its faces with a hash that follows the file's place in the repository
    const font = (v: string) => v.replace(/_[0-9a-f]{6}\b/g, "");
    const style = (el: Element, pseudo: string | null) => {
      const cs = getComputedStyle(el, pseudo);
      const row: Record<string, string> = {};
      for (const p of props)
        row[p] = p === "font-family" ? font(cs.getPropertyValue(p)) : cs.getPropertyValue(p);
      return row;
    };
    const kids = (el: Element): Element[] =>
      Array.from(el.children).flatMap((c) => (c.classList.contains("pz-plans") ? kids(c) : [c]));
    const walk = (el: Element, path: string) => {
      const r = el.getBoundingClientRect();
      const box = [r.x - at.x, r.y - at.y, r.width, r.height].map((n) => n.toFixed(1)).join(" ");
      out[path] = { box, ...style(el, null) };
      for (const pseudo of ["::before", "::after"]) {
        const row = style(el, pseudo);
        if (row.content !== "none" && row.content !== "normal") out[`${path}${pseudo}`] = row;
      }
      const seen: Record<string, number> = {};
      for (const c of kids(el)) {
        const plan = c.getAttribute("data-plan");
        const name = `${c.tagName.toLowerCase()}${plan ? `[${plan}]` : ""}`;
        seen[name] = (seen[name] ?? 0) + 1;
        walk(c, `${path} > ${name}:${seen[name]}`);
      }
    };
    walk(root, "section");
    return out;
  }, PROPS);
}

type Print = { elements: number; sha256: string };

/** A reading's fingerprint: how many elements it has and a hash of all of it, in the order read. */
function print(r: Reading): Print {
  return {
    elements: Object.keys(r).length,
    sha256: createHash("sha256").update(JSON.stringify(r)).digest("hex"),
  };
}

for (const where of PAGES)
  for (const mode of MODES)
    for (const size of SIZES)
      test(`${where.path} looks as it did, ${mode}, ${size.name}`, async ({ page }) => {
        if (where.as) {
          const as = where.as;
          await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
            route.continue({ headers: { ...route.request().headers(), "x-dev-as": as } })
          );
        }
        await page.addInitScript((m) => localStorage.setItem("karman-site-theme", m), mode);
        await page.setViewportSize({ width: size.width, height: size.height });
        await page.goto(where.path, { timeout: 45_000 });
        const section = page.locator("section.pz");
        await expect(section).toBeVisible({ timeout: 15_000 });
        await expect(page.locator("#ks")).toHaveAttribute("data-mode", mode, { timeout: 5_000 });
        await Promise.race([
          page.evaluate(() => document.fonts.ready.then(() => true)),
          page.waitForTimeout(3_000),
        ]);
        mkdirSync(OUT, { recursive: true });
        const switchTo = page.locator(".pz-switch").getByRole("tab");
        const reading: Record<string, Reading> = {};
        for (const [i, side] of (["self", "tutor"] as const).entries()) {
          await switchTo.nth(i).click({ timeout: 5_000 });
          await expect(page.locator(`[data-side="${side}"]`)).toHaveCount(1, { timeout: 5_000 });
          // the mouse rests off the cards, so no card is lifted by hover
          await page.mouse.move(0, 0);
          await page.locator(".pz-cards").scrollIntoViewIfNeeded({ timeout: 5_000 });
          const still = await settle(page);
          test.info().annotations.push({ type: "reduced motion", description: String(still) });
          reading[side] = await read(page);
          await page.screenshot({
            path: `${OUT}/${where.name}-${mode}-${size.name}-${side}.png`,
            fullPage: true,
          });
        }
        const key = `${where.name}-${mode}-${size.name}`;
        writeFileSync(`${OUT}/${key}.json`, JSON.stringify(reading, null, 1));
        const saved = JSON.parse(readFileSync(SAVED, "utf8")) as Record<string, Print>;
        for (const side of ["self", "tutor"] as const)
          expect(
            print(reading[side]),
            `${key} ${side}: differs from main; compare ${OUT}/${key}.json with an E2E run on main`
          ).toEqual(saved[`${key} ${side}`]);
      });
