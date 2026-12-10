// The reserve welcome's gap line ("From 1180 to 1400…") and the small "Change the scores" link under it sit
// straight on the filmed descent, with no card behind them (components/footage, PR 469). They hold still at
// their own film's point (RESERVE_GAP_AT in app/onboarding/_steps/shared.ts: 0.33 dark, 0.38 light), where
// both read. This reads them against the real pixels the way scripts/dev/footage-contrast.mjs does: the words
// are hidden (and their halo, so the halo is extra margin, never the proof), the screen is photographed, and
// each line's ink is compared with the darkest and the lightest tenth of the pixels under it. The headline is
// large text (Young Serif 400, 24 to 32 px): 3 to 1. The link is body text (15.5 px, 600): 4.5 to 1.
//
// It runs with the suite's reduced motion (playwright.config.ts), where the film must land on that exact
// point with no glide (the guided forms' held branch in Footage.tsx), and again with motion on.
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { RESERVE_GAP_AT } from "../../src/app/onboarding/_steps/shared";

const WIDTHS: [number, number][] = [
  [390, 844],
  [430, 932],
  [768, 1024],
  [1440, 900],
];

const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (c: number[]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

type Line = { what: string; color: number[]; x: number; y: number; w: number; h: number };

async function toGapLine(page: Page, film: "dark" | "light") {
  // reads only, against the live database; the one write let through is the cookie note's answer, which
  // only sets a cookie (api/consent)
  await page.route("**/*", (r) =>
    ["GET", "HEAD"].includes(r.request().method()) ||
    new URL(r.request().url()).pathname === "/api/consent"
      ? r.continue()
      : r.abort()
  );
  await page.addInitScript((m) => {
    try {
      sessionStorage.setItem("karman:claim-seen", "1");
      localStorage.setItem("karman-site-theme", m);
    } catch {
      // storage blocked: the page falls back to the colour scheme set below
    }
  }, film);
  await page.goto("/dev/registration?score=1");
  // the page's own handlers run; only the browser's native form navigation is stopped
  await page.evaluate(() => document.addEventListener("submit", (e) => e.preventDefault(), true));
  // a first-time visitor's cookie note: on a phone it sits over the form's button and the link under the
  // line, so it is answered first, as a visitor would and as portals-mvp.spec.ts does (Essentials only)
  const note = page.getByRole("dialog").filter({ hasText: "Cookie Monster" });
  const shown = await note
    .waitFor({ state: "visible", timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  if (shown) {
    await note.getByRole("button", { name: "Essentials only" }).click();
    await expect(note).toHaveCount(0);
  }
  const say = page.locator(".ob-moment .ob-say");
  // hello, score (filled in), goal (filled in), the gap line
  for (let k = 0; k < 3; k++) {
    if ((await say.textContent())?.trim().startsWith("From")) break;
    const before = (await say.textContent()) ?? "";
    await page.locator("form button[type=submit].btn").first().click();
    await expect(say).not.toHaveText(before, { timeout: 10_000 });
  }
  await expect(say).toHaveText(/^From/);
  await expect(note).toHaveCount(0);
  await expect(page.locator("#ks")).toHaveAttribute("data-mode", film);
  // resting exactly at its film's point
  await page.waitForFunction(
    (at) => Math.abs(Number(document.getElementById("ks")?.dataset.flown) - at) < 1e-6,
    RESERVE_GAP_AT[film]
  );
  // the film is drawing (not the poster), and every frame it fetches has arrived and been drawn
  await expect(page.locator("canvas[data-on]")).toHaveCount(1, { timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2000);
  await expect(page.locator("#ks")).toHaveAttribute(
    "data-light",
    film === "light" ? "day" : "dawn"
  );
}

async function read(page: Page, width: number) {
  const lines: Line[] = await page.evaluate(() => {
    const out: Line[] = [];
    for (const [what, sel] of [
      ["headline", ".ob-moment .ob-say"],
      ["link", "button.ob-fix"],
    ]) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const color = getComputedStyle(el)
        .color.match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number);
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const r of range.getClientRects())
        if (r.width > 6 && r.height > 6)
          out.push({ what, color, x: r.left, y: r.top, w: r.width, h: r.height });
    }
    return out;
  });
  expect(lines.map((l) => l.what)).toEqual(expect.arrayContaining(["headline", "link"]));
  // nothing may sit in front of the words being read: the screenshot would read that, not the film
  const covered = await page.evaluate((ls) => {
    const sel: Record<string, string> = { headline: ".ob-moment .ob-say", link: "button.ob-fix" };
    const out: string[] = [];
    for (const l of ls) {
      const own = document.querySelector(sel[l.what]);
      const top = document.elementFromPoint(l.x + l.w / 2, l.y + l.h / 2);
      if (own && top && !own.contains(top)) {
        const name = `${top.tagName.toLowerCase()}${top.id ? `#${top.id}` : ""}${
          typeof top.className === "string" && top.className
            ? `.${top.className.split(" ").join(".")}`
            : ""
        }`;
        const box = top.closest("[role=dialog]");
        out.push(
          `${l.what} is covered by ${name}${box ? ` (in ${box.getAttribute("aria-labelledby") ?? "a dialog"})` : ""}`
        );
      }
    }
    return out;
  }, lines);
  expect(covered, covered.join("; ")).toEqual([]);
  const hide = await page.addStyleTag({
    content:
      "body *{transition:none!important;color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;text-shadow:none!important}",
  });
  await page.waitForTimeout(300);
  const { data, info } = await sharp(await page.screenshot())
    .raw()
    .toBuffer({ resolveWithObject: true });
  await hide.evaluate((n) => (n as HTMLElement).remove());
  const scale = info.width / width;
  const worst: Record<string, number> = {};
  for (const l of lines) {
    const px: number[][] = [];
    for (
      let y = Math.floor((l.y + l.h * 0.24) * scale);
      y < Math.floor((l.y + l.h * 0.82) * scale);
      y += 2
    )
      for (let x = Math.floor(l.x * scale); x < Math.floor((l.x + l.w) * scale); x += 3) {
        const i = (y * info.width + x) * info.channels;
        px.push([data[i], data[i + 1], data[i + 2]]);
      }
    px.sort((a, b) => lum(a) - lum(b));
    const ink = lum(l.color);
    const r = Math.min(
      ratio(ink, lum(px[Math.floor(px.length * 0.1)])),
      ratio(ink, lum(px[Math.floor(px.length * 0.9)]))
    );
    worst[l.what] = Math.min(worst[l.what] ?? Infinity, r);
  }
  return worst;
}

for (const motion of ["reduce", "no-preference"] as const) {
  test.describe(`reserve gap line on the film, motion ${motion}`, () => {
    for (const film of ["dark", "light"] as const)
      for (const [w, h] of WIDTHS) {
        test(`${film} film, ${w} wide: headline 3 to 1, link 4.5 to 1`, async ({ page }) => {
          test.setTimeout(120_000);
          await page.setViewportSize({ width: w, height: h });
          await page.emulateMedia({ colorScheme: film, reducedMotion: motion });
          await toGapLine(page, film);
          const worst = await read(page, w);
          test.info().annotations.push({ type: "contrast", description: JSON.stringify(worst) });
          expect(worst.headline).toBeGreaterThanOrEqual(3);
          expect(worst.link).toBeGreaterThanOrEqual(4.5);
        });
      }
  });
}
