// Every glass tint in the real quiz screen, photographed and measured (src/lib/portal/glass-tints.ts).
// For each tint, light and dark, desktop, tablet and phone: an answer picked, the calculator open
// with a graph, a slider and a table, the reference sheet, a right and a wrong answer with the
// explanation beside the question, a typed answer, a passage, and the Exit window. Only the made-up
// questions of /dev/glass-tints are shown (the repository is public).
//
// Contrast is measured on the real pixels, the way home-journey-check.mjs does it: every line of
// text is found, the words are hidden, the screen is photographed again, and each line's own color
// is compared with the darkest and the lightest tenth of the pixels behind its letters.
//
// Usage: node scripts/dev/glass-tints-shots.mjs [baseUrl] [outDir] [tints]
//   tints: a comma list (default all six). MODES, SIZES narrow the run; CITY=1 measures the
//   challenge question's thinner glass over its city instead. PLACE=1 shows that one of the
//   portal's places (its number in src/lib/places/places.ts), alive, behind the glass, and not only its
//   still picture. Writes <outDir>/<tint>-<mode>-<size>-<shot>.png and
//   <outDir>/contrast.json; exits 1 if any line is under WCAG AA.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3466";
const out = process.argv[3] ?? "tmp/glass-tints";
const tints = (process.argv[4] ?? "frost,blue,rose,green,purple,teal").split(",");
const place = process.env.PLACE;
mkdirSync(out, { recursive: true });

const SIZES = [
  ["desktop", 1440, 900, false],
  ["tablet", 820, 1180, true],
  ["phone", 390, 844, true],
];
const HIDE_DEV =
  "nextjs-portal,[role='dialog'][aria-labelledby='replay-consent-title']{display:none!important}";
// the words go, and so do a figure's lines: a label sits on the glass, not on its own axis
const HIDE_WORDS =
  "*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;caret-color:transparent!important}" +
  "svg *{visibility:hidden!important}";

const lum = (r, g, b) => {
  const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

const browser = await chromium.launch(
  process.env.PW_BUNDLED
    ? {}
    : { channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] }
);
const results = [];
let under = 0;

/** Every visible line of text on the screen, with its color and the size it needs. */
const findLines = (page) =>
  page.evaluate(() => {
    const lines = [];
    // what lies over the page: words outside it but under it are not on show (a covering pane may
    // let a pointer through, so elementFromPoint alone does not see it)
    const covers = [
      ...document.querySelectorAll("[data-calculator-window],[role='dialog'],[aria-modal='true']"),
    ]
      .filter(
        (c) => getComputedStyle(c).visibility === "visible" && c.getBoundingClientRect().width > 0
      )
      .map((c) => [c, c.getBoundingClientRect()]);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent.trim()) continue;
      if (el.closest("nextjs-portal,script,style,[hidden],.sr-only,.katex-mathml")) continue;
      // a control that cannot be used yet needs no contrast (WCAG 1.4.3)
      if (el.closest("[disabled],[aria-disabled='true']")) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility !== "visible") continue;
      let o = 1;
      for (let p = el; p; p = p.parentElement) o *= +getComputedStyle(p).opacity;
      if (o < 0.05) continue;
      const svg = el instanceof SVGElement;
      const said = svg && cs.fill && cs.fill !== "none" ? cs.fill : cs.color;
      const paint = said.match(/[\d.]+/g);
      if (!paint) continue;
      // color(srgb 0.96 0.94 0.9) (a color-mix) counts from 0 to 1, rgb() from 0 to 255
      const k = said.startsWith("color(") ? 255 : 1;
      const [r, g, b] = paint.slice(0, 3).map((v) => +v * k);
      const a = paint.length > 3 ? +paint[3] : 1;
      const size = parseFloat(cs.fontSize);
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const box of range.getClientRects()) {
        if (box.width < 4 || box.height < 4) continue;
        if (box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth)
          continue;
        // a line cut by the edge of the pane it scrolls in is on its way out of view
        let cut = false;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const o = getComputedStyle(p).overflowY;
          if (o === "visible") continue;
          const r = p.getBoundingClientRect();
          if (box.top < r.top - 1 || box.bottom > r.bottom + 1) cut = true;
          break;
        }
        if (cut) continue;
        if (
          covers.some(
            ([c, r]) =>
              !c.contains(el) &&
              box.left < r.right &&
              box.right > r.left &&
              box.top < r.bottom &&
              box.bottom > r.top
          )
        )
          continue;
        // words under the calculator, a sheet or the edge of a scrolled pane are not on show
        const cx = Math.min(innerWidth - 1, Math.max(0, box.left + box.width / 2));
        const cy = Math.min(innerHeight - 1, Math.max(0, box.top + box.height / 2));
        const top = document.elementFromPoint(cx, cy);
        if (!top) continue;
        if (!(top === el || el.contains(top) || top.contains(el))) {
          // a small piece laid over its own words (a calculator row's caret, a choice's face) is
          // the same place; something that shares only the page with them covers them
          let common = top.parentElement;
          while (common && !common.contains(el)) common = common.parentElement;
          const area = common ? common.getBoundingClientRect() : null;
          if (!area || area.width * area.height > innerWidth * innerHeight * 0.25) continue;
        }
        lines.push({
          text: n.textContent.trim().slice(0, 32),
          color: [r, g, b],
          alpha: a * o,
          need: size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5,
          x: Math.max(0, box.left),
          y: Math.max(0, box.top),
          w: Math.min(innerWidth, box.right) - Math.max(0, box.left),
          h: Math.min(innerHeight, box.bottom) - Math.max(0, box.top),
        });
      }
    }
    return lines;
  });

async function measure(page, width, name) {
  const lines = await findLines(page);
  const hide = await page.addStyleTag({ content: HIDE_WORDS });
  await page.waitForTimeout(120);
  const bare = await page.screenshot({ type: "png" });
  if (process.env.KEEP_BARE) writeFileSync(`${out}/${name}-bare.png`, bare);
  const { data, info } = await sharp(bare).raw().toBuffer({ resolveWithObject: true });
  await hide.evaluate((el) => el.remove());
  const scale = info.width / width;
  const bad = [];
  let lowest = Infinity;
  for (const l of lines) {
    const px = [];
    for (
      let y = Math.floor((l.y + l.h * 0.2) * scale);
      y < Math.floor((l.y + l.h * 0.85) * scale);
      y += 2
    )
      for (let x = Math.floor(l.x * scale); x < Math.floor((l.x + l.w) * scale); x += 2) {
        if (x >= info.width || y >= info.height) continue;
        const i = (y * info.width + x) * info.channels;
        px.push([data[i], data[i + 1], data[i + 2]]);
      }
    if (!px.length) continue;
    const ls = px.map((p) => lum(...p)).sort((a, b) => a - b);
    const worst = Math.min(
      ...[0.1, 0.9].map((q) => {
        const bgL = ls[Math.floor(ls.length * q)];
        // a see-through ink is blended with what is behind it before it is compared
        const bg = px.find((p) => lum(...p) === bgL);
        const ink = l.color.map((c, i) => c * l.alpha + bg[i] * (1 - l.alpha));
        return ratio(lum(...ink), bgL);
      })
    );
    lowest = Math.min(lowest, worst);
    if (worst < l.need)
      bad.push({
        text: l.text,
        ratio: +worst.toFixed(2),
        need: l.need,
        ink: l.color.join(","),
        alpha: +l.alpha.toFixed(2),
      });
  }
  return { lines: lines.length, lowest: +lowest.toFixed(2), bad };
}

async function shot(page, name, width, meta) {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}/${name}.png` });
  const m = await measure(page, width, name);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  results.push({ name, ...meta, sidewaysPx: wide, ...m });
  under += m.bad.length;
  console.log(
    `${m.bad.length ? "FAIL" : "ok  "} ${name}  lowest ${m.lowest}  lines ${m.lines}${wide > 0 ? `  SIDEWAYS ${wide}px` : ""}` +
      (m.bad.length
        ? "\n       " +
          m.bad
            .slice(0, 6)
            .map((b) => `${b.ratio} < ${b.need} "${b.text}" ink ${b.ink}/${b.alpha}`)
            .join("\n       ")
        : "")
  );
}

async function open(page, query) {
  // the dev server may be restarting: try again for a while before giving up
  for (let tries = 0; ; tries++) {
    try {
      await page.goto(`${base}/dev/glass-tints?${query}`, { waitUntil: "load", timeout: 120000 });
      break;
    } catch (e) {
      if (tries >= 20) throw e;
      await page.waitForTimeout(5000);
    }
  }
  await page.waitForSelector("[data-quiz-shell]", { timeout: 60000 });
  await page.addStyleTag({ content: HIDE_DEV });
  // the world behind the glass is up: the place's still picture, or with PLACE its first live one
  if (place) await page.waitForSelector(".kp-backdrop[data-painted]", { timeout: 30000 });
  await page.waitForTimeout(2600);
}

for (const tint of tints) {
  for (const mode of (process.env.MODES ?? "light,dark").split(",")) {
    for (const [size, width, height, touch] of SIZES.filter(([s]) =>
      (process.env.SIZES ?? "desktop,tablet,phone").includes(s)
    )) {
      const ctx = await browser.newContext({
        viewport: { width, height },
        hasTouch: touch,
        isMobile: size === "phone",
        deviceScaleFactor: size === "desktop" ? 1 : 2,
        colorScheme: mode,
        reducedMotion: place ? "no-preference" : "reduce",
      });
      // a driven browser keeps the place's still picture unless the page asks (lib/places/stage.ts)
      if (place)
        await ctx.addInitScript((n) => {
          window.kpPlaceInTests = true;
          const set = () => document.documentElement?.setAttribute("data-kp-place", n);
          new MutationObserver((_, o) => (set(), document.body && o.disconnect())).observe(
            document,
            {
              childList: true,
              subtree: true,
            }
          );
          sessionStorage.setItem("karman:valley-soft", "1");
        }, place);
      const page = await ctx.newPage();
      const night = mode === "dark" ? "1" : "0";
      // CITY=1: the challenge question's thinner glass over its city, the answering screens only
      const city = !!process.env.CITY;
      const at = `tint=${tint}&night=${night}${city ? "&world=city" : ""}`;
      const key = `${tint}-${city ? "city-" : ""}${mode}-${size}`;
      const meta = { tint, mode, size, world: city ? "city" : "landscape" };

      // an answer picked
      await open(page, `${at}&q=graph&state=open`);
      await page.getByRole("radio").nth(2).click();
      await page.mouse.move(2, Math.round(height / 2));
      await shot(page, `${key}-1-picked`, width, meta);

      if (!city) {
        // the calculator: a curve with a slider, and a table
        await page.getByRole("button", { name: "Toggle Karman calculator", exact: true }).click();
        await page.waitForFunction(() => !!globalThis.__calculatorHarness, null, {
          timeout: 30000,
        });
        await page.evaluate(() =>
          globalThis.__calculatorHarness.engine.setExpressions([
            { id: "f", latex: "y=a\\left(x-2\\right)^{2}-3" },
            { id: "a", latex: "a=1" },
            {
              id: "t",
              type: "table",
              columns: [
                { latex: "x_{1}", values: ["0", "1", "2", "3", "4"] },
                { latex: "y_{1}", values: ["1", "-2", "-3", "-2", "1"] },
              ],
            },
          ])
        );
        await page.waitForTimeout(900);
        await shot(page, `${key}-2-calculator`, width, meta);
        await page.getByRole("button", { name: "Toggle Karman calculator", exact: true }).click();
        await page.waitForTimeout(500);

        // the reference sheet
        await page.getByRole("button", { name: "Reference" }).first().click();
        await page.waitForTimeout(700);
        await shot(page, `${key}-3-reference`, width, meta);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(400);

        // the Exit window
        await page.getByRole("button", { name: "Exit" }).first().click();
        await page.waitForTimeout(600);
        await shot(page, `${key}-4-exit`, width, meta);
      }

      // wrong and right, with the explanation
      await open(page, `${at}&q=graph&state=wrong`);
      await shot(page, `${key}-5-wrong`, width, meta);
      await open(page, `${at}&q=graph&state=right`);
      await shot(page, `${key}-6-right`, width, meta);

      // a typed answer, then its explanation
      await open(page, `${at}&q=typed&state=open`);
      const box = page.locator("[data-quiz-shell] input").first();
      await box.click();
      await box.pressSequentially("22");
      await shot(page, `${key}-7-typed`, width, meta);
      await open(page, `${at}&q=typed&state=wrong`);
      await shot(page, `${key}-8-typed-wrong`, width, meta);

      // a passage
      await open(page, `${at}&q=reading&state=right`);
      await shot(page, `${key}-9-reading`, width, meta);

      await ctx.close();
    }
  }
}

writeFileSync(`${out}/contrast.json`, JSON.stringify(results, null, 1));
await browser.close();
console.log(under ? `\n${under} line(s) under WCAG AA` : "\nevery line meets WCAG AA");
process.exit(under ? 1 : 0);
