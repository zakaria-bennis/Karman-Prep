// Does anything on the college scores page run nearer to one edge of the screen than to the other, out of its own
// card, or over the arrow beside it? The usual check (is the page wider than the screen?) misses it, because the site hides
// what runs over: on 2026-12-25 a page's cards ended one pixel from the edge of a phone and nothing said so.
// Runs in CI (.github/workflows/public-audit.yml) against a production build.
//
//   node scripts/dev/public-edges-check.mjs --base http://localhost:3000 --out audit/edges
//     [--pages /sat-scores-for-colleges,/faq] [--modes light,dark] [--widths 320,375,430,768,1024] [--concurrency 3]
// Uses the installed Chrome (or PW_CHROME, a path); PW_BUNDLED=1 uses Playwright's own Chromium.
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

/** Runs in the page. Every word, card, table, button and picture in the page's own part, as it is laid out. */
export function findFaults() {
  const wide = document.documentElement.clientWidth;
  const faults = [];
  const name = (el) => {
    const cls = el.closest("[class]")?.classList[0];
    return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""} "${(el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 32)}"`;
  };
  const skip = '[aria-hidden="true"], script, style, option, .mist, .hd, footer, svg *';
  const root = document.querySelector("#ks main") ?? document.querySelector("#ks") ?? document.body;
  const painted = (s) =>
    (s.backgroundColor !== "transparent" && !/(,|\/) ?0\)$/.test(s.backgroundColor)) ||
    ["Top", "Right", "Bottom", "Left"].some((k) => parseFloat(s[`border${k}Width`]) > 0);
  /** Something that scrolls sideways on purpose holds what is in it. */
  const scroller = (el) => {
    for (let a = el.parentElement; a && a !== root; a = a.parentElement)
      if (/auto|scroll/.test(getComputedStyle(a).overflowX) && a.scrollWidth > a.clientWidth + 1)
        return a;
    return null;
  };
  const wordsOf = (el) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === 3 && n.data.trim())
      .flatMap((n) => {
        const range = document.createRange();
        range.selectNodeContents(n);
        return [...range.getClientRects()];
      })
      .filter((r) => r.width > 1 && r.height > 1);
  const seen = [];
  for (const el of root.querySelectorAll("*")) {
    if (el.closest(skip) || !el.checkVisibility?.({ visibilityProperty: true })) continue;
    const s = getComputedStyle(el);
    if (s.position === "fixed" || s.clipPath !== "none" || s.clip !== "auto") continue;
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const words = wordsOf(el);
    const shown = painted(s) || /^(svg|IMG|INPUT|SELECT|BUTTON|TABLE)$/.test(el.tagName);
    if (!scroller(el))
      for (const r of [...(shown ? [box] : []), ...words])
        // a band of color that runs the whole width is meant to
        if (!(r.left <= 0.5 && r.right >= wide - 0.5))
          seen.push({ el, left: r.left, right: wide - r.right });
    if (!words.length) continue;
    // its words stay inside the card or button they are on
    let card = el;
    while (card && card !== root && !painted(getComputedStyle(card))) card = card.parentElement;
    if (card && card !== root) {
      const c = card.getBoundingClientRect();
      const over = Math.max(...words.map((r) => Math.max(r.right - c.right, c.left - r.left)));
      if (over > 1) faults.push(`${name(el)} runs ${over.toFixed(0)}px out of its card`);
    }
    // and clear of the arrow beside them
    for (const svg of el.closest("a, button")?.querySelectorAll("svg") ?? []) {
      const a = svg.getBoundingClientRect();
      if (
        a.width > 2 &&
        words.some(
          (r) =>
            Math.min(r.right, a.right) - Math.max(r.left, a.left) > 1 &&
            Math.min(r.bottom, a.bottom) - Math.max(r.top, a.top) > 3
        )
      )
        faults.push(`${name(el)} runs into its arrow`);
    }
  }
  if (!seen.length) return ["nothing was found to measure"];
  const left = Math.min(...seen.map((x) => x.left));
  const right = Math.min(...seen.map((x) => x.right));
  if (Math.abs(left - right) > 1.5) {
    const side = right < left ? "right" : "left";
    const near = seen.filter((x) => x[side] < Math.max(left, right) - 1.5);
    for (const x of near.slice(0, 4))
      faults.push(
        `${name(x.el)} ends ${x[side].toFixed(0)}px from the ${side} edge; the margin is ${Math.max(left, right).toFixed(0)}px`
      );
  }
  return [...new Set(faults)];
}

async function run() {
  const arg = (key, fallback) => {
    const i = process.argv.indexOf(`--${key}`);
    return i > -1 ? process.argv[i + 1] : fallback;
  };
  const list = (v) => v.split(",").filter(Boolean);
  const base = arg("base", "http://localhost:3000");
  const out = arg("out", "public-audit/edges");
  const pages = list(arg("pages", "")).length
    ? list(arg("pages", ""))
    : ["/sat-scores-for-colleges"];
  const modes = list(arg("modes", "light,dark"));
  const widths = list(arg("widths", "320,375,430,768,1024")).map(Number);
  const browser = await chromium.launch(
    process.env.PW_CHROME
      ? { executablePath: process.env.PW_CHROME }
      : process.env.PW_BUNDLED
        ? {}
        : { channel: "chrome" }
  );
  const queue = pages.flatMap((at) => modes.map((mode) => ({ at, mode })));
  const total = queue.length * widths.length;
  const faults = [];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { at, mode } = job;
      const context = await browser.newContext({
        viewport: { width: widths[0], height: 900 },
        colorScheme: mode,
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      const res = await page.goto(base + at, { waitUntil: "load", timeout: 60_000 });
      if (!res?.ok()) faults.push({ at, mode, width: "-", fault: `answered ${res?.status()}` });
      else {
        await page.waitForSelector("#ks");
        await page.evaluate(async (m) => {
          document.getElementById("ks").dataset.mode = m;
          await document.fonts.ready;
        }, mode);
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 });
          await page.waitForTimeout(250);
          for (const fault of await page.evaluate(findFaults))
            faults.push({ at, mode, width, fault });
        }
      }
      await context.close();
    }
  };
  await Promise.all(Array.from({ length: Number(arg("concurrency", "3")) }, worker));
  await browser.close();
  const lines = [
    "## Edges of the college scores page",
    "",
    `${pages.length} pages, ${modes.join(" and ")}, at ${widths.join(", ")} wide: ${total} looks, ${faults.length} faults.`,
    ...(faults.length ? ["", "| Page | Mode | Width | Fault |", "| --- | --- | --- | --- |"] : []),
    ...faults.map(
      (f) => `| ${f.at} | ${f.mode} | ${f.width} | ${f.fault.replaceAll("|", "\\|")} |`
    ),
    "",
  ];
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/edges.md`, lines.join("\n"));
  console.log(lines.join("\n"));
  if (faults.length) process.exit(1);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await run();
