// Full-size pictures of the three sample explanation figures (/dev/explanation-figures: a table, a
// graph, a geometry figure) in the quiz's explanation pane and in the Mistake Log, on a phone, a
// tablet and a desktop, dark and light. Each picture is also checked: the figure is drawn, nothing
// scrolls sideways (the page, or the pane the figure sits in), and the figure's ink is light on
// dark and dark on light. The dev server must be running.
// Usage: node scripts/dev/explanation-figure-shots.mjs [outDir] [baseUrl]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "prototypes/shots/explanation-figures-2026-12-01";
const base = process.argv[3] ?? "http://localhost:3351";
mkdirSync(out, { recursive: true });

const SIZES = {
  phone: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
// SAMPLES=graph SIZES=phone narrows a run to what is being worked on
const SAMPLES = (process.env.SAMPLES ?? "table,graph,geometry").split(",");
const ONLY_SIZES = process.env.SIZES?.split(",");
const VIEWS = ["quiz", "log"];
const HIDE =
  'nextjs-portal,[role="dialog"][aria-labelledby="replay-consent-title"]{display:none!important}';

/** What the page says about its explanation figure. */
function inspect() {
  const fig = document.querySelector("[data-explanation-figure]");
  const sideways = document.documentElement.scrollWidth > window.innerWidth + 1;
  if (!fig) return { drawn: false, sideways };
  // a mark of the figure's own: a label, else a drawn line, else a table cell
  const mark =
    fig.querySelector("figure svg text, table td") ?? fig.querySelector("figure svg path[stroke]");
  const style = mark ? getComputedStyle(mark) : null;
  const ink = !style
    ? ""
    : mark.tagName === "text"
      ? style.fill
      : mark.tagName === "path"
        ? style.stroke
        : style.color;
  // what a student reads: typeset math keeps its source in a hidden note, which is not shown
  const shown = fig.cloneNode(true);
  for (const hidden of shown.querySelectorAll("annotation, .katex-mathml")) hidden.remove();
  // the nearest box that scrolls up and down holds the explanation: it must not scroll sideways
  let pane = fig.parentElement;
  while (pane && pane !== document.body) {
    const o = getComputedStyle(pane).overflowY;
    if ((o === "auto" || o === "scroll") && pane.scrollHeight > pane.clientHeight) break;
    pane = pane.parentElement;
  }
  const box = fig.getBoundingClientRect();
  return {
    drawn: !!fig.querySelector("svg, table"),
    sideways,
    paneSideways: !!pane && pane !== document.body && pane.scrollWidth > pane.clientWidth + 1,
    offScreen: box.left < -1 || box.right > window.innerWidth + 1,
    width: Math.round(box.width),
    height: Math.round(box.height),
    ink,
    caret: shown.textContent.includes("^"),
    words: [...fig.querySelectorAll("figure svg text")].map((t) => t.textContent).join("|"),
  };
}

/** Whether a css color is light (true) or dark (false). */
function light(color) {
  const n = (color.match(/[\d.]+/g) ?? []).map(Number);
  if (n.length < 3) return null;
  const [r, g, b] = color.startsWith("color(") ? n.map((v) => v * 255) : n;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
}

const browser = await chromium.launch(process.env.PW_BUNDLED ? {} : { channel: "chrome" });
const problems = [];
const rows = [];
for (const [size, opts] of Object.entries(SIZES)) {
  if (ONLY_SIZES && !ONLY_SIZES.includes(size)) continue;
  for (const mode of ["dark", "light"]) {
    const ctx = await browser.newContext({ ...opts, colorScheme: mode, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    page.on("pageerror", (e) =>
      problems.push(`${size} ${mode}: PAGEERROR ${e.message.slice(0, 200)}`)
    );
    const shots = [
      ...SAMPLES.flatMap((sample) => VIEWS.map((view) => ({ sample, view, figure: 1 }))),
      // the same explanation without its figure, to compare
      ...(size === "desktop" && SAMPLES.includes("table")
        ? VIEWS.map((view) => ({ sample: "table", view, figure: 0 }))
        : []),
    ];
    for (const { sample, view, figure } of shots) {
      const name = `${view}-${sample}${figure ? "" : "-no-figure"}-${size}-${mode}`;
      const url = `${base}/dev/explanation-figures?sample=${sample}&view=${view}&night=${mode === "dark" ? 1 : 0}&figure=${figure}&bar=0`;
      await page.goto(url, { waitUntil: "load", timeout: 180000 });
      await page.addStyleTag({ content: HIDE });
      if (figure)
        await page
          .waitForSelector("[data-explanation-figure] :is(svg, table)", { timeout: 30000 })
          .catch(() => {});
      await page.waitForTimeout(Number(process.env.WAIT ?? 2500));
      const seen = await page.evaluate(inspect);
      rows.push({ name, ...seen });
      if (figure && !seen.drawn) problems.push(`${name}: the figure is not drawn`);
      if (!figure && seen.drawn !== false) problems.push(`${name}: a figure where there is none`);
      if (seen.sideways) problems.push(`${name}: the page scrolls sideways`);
      if (seen.paneSideways) problems.push(`${name}: the explanation scrolls sideways`);
      if (seen.offScreen) problems.push(`${name}: the figure runs off the screen`);
      if (seen.caret) problems.push(`${name}: a caret is printed in the figure`);
      if (figure && seen.ink && light(seen.ink) !== (mode === "dark"))
        problems.push(`${name}: the ink (${seen.ink}) does not suit ${mode} mode`);
      await page.screenshot({
        path: `${out}/${name}.jpg`,
        type: "jpeg",
        quality: 85,
        fullPage: true,
      });
    }
    await ctx.close();
  }
}
await browser.close();
console.table(rows);
console.log(problems.length ? `PROBLEMS\n${problems.join("\n")}` : "No problems found.");
process.exit(problems.length ? 1 : 0);
