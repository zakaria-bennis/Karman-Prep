// Text contrast on every public page (SITE_PAGES), light and dark, at phone 390 and desktop 1440, measured
// on the real pixels: the method of home-journey-check.mjs and footage-contrast.mjs. Each screen of the
// page is walked from top to bottom; on each, every line of text that is really showing (not faded out,
// not covered, not off the side) is found, the words are hidden, the screen is photographed, and each
// line's own colour is compared with the darkest and the lightest tenth of the pixels under its letters.
// Need: 4.5:1, or 3:1 for large text (24 px, or 18.66 px bold). A glow behind the words (text-shadow) is
// part of what the reader sees, so it stays in the photograph; --no-halo takes it out, as
// footage-contrast.mjs does. The logo and text hidden from screen readers are not measured.
// Runs in CI (.github/workflows/public-audit.yml) against a production build.
//
//   node scripts/dev/public-contrast-check.mjs --base http://localhost:3000 --out audit/contrast
//     [--pages /,/faq] [--modes light,dark] [--sizes phone,desk] [--concurrency 3] [--no-halo]
// The home page flies the valley as it scrolls, so there it is drawn even with no graphics card, held still
// at each stop (lib/valley/engine.ts). Every other page rests at the place in the still pictures.
// Uses the installed Chrome (or PW_CHROME, a path); PW_BUNDLED=1 uses Playwright's own Chromium.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";
import { publicPages } from "./public-pages.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const base = arg("base", "http://localhost:3000");
const out = arg("out", "public-audit/contrast");
const list = (v) => v.split(",").filter(Boolean);
const pages = list(arg("pages", "")).length ? list(arg("pages", "")) : publicPages();
const modes = list(arg("modes", "light,dark"));
const SIZES = { phone: [390, 844], desk: [1440, 900] };
const sizes = list(arg("sizes", "phone,desk"));
const halo = !process.argv.includes("--no-halo");
const concurrency = Number(arg("concurrency", "3"));

const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const slug = (p) => (p === "/" ? "home" : p.slice(1).replaceAll("/", "-"));

mkdirSync(`${out}/crops`, { recursive: true });
const browser = await chromium.launch(
  process.env.PW_CHROME
    ? { executablePath: process.env.PW_CHROME }
    : process.env.PW_BUNDLED
      ? {}
      : { channel: "chrome" }
);

/** Every line of text on the screen that a reader can see, with its colour and where it sits. */
function findLines({ withHeader }) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  // any colour syntax (rgb, oklch, color-mix...) to sRGB 0-255 and alpha 0-1, as the browser draws it
  const rgba = (c) => {
    cx.clearRect(0, 0, 1, 1);
    cx.fillStyle = "#000";
    cx.fillStyle = c;
    cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const path = (el) => {
    const bits = [];
    for (let a = el; a && a.id !== "ks" && bits.length < 3; a = a.parentElement)
      bits.unshift(a.tagName.toLowerCase() + (a.classList[0] ? `.${a.classList[0]}` : ""));
    return bits.join(" > ");
  };
  const hd = document.querySelector(".hd");
  const hdBox = hd?.getBoundingClientRect();
  // the bar's wash fades out over 118px below it, hiding words on their way out under the bar (painted.css
  // .hd::before); at the very top of a page it is not there yet
  const below = hdBox && hdBox.bottom > 0 && scrollY > 0 ? hdBox.bottom + 118 : 0;
  const root = document.getElementById("ks") ?? document.body;
  const lines = [];
  // the text and which of its boxes each line is, to see after the photographs whether it moved
  const nodes = (window.__kpLines = []);
  let gradient = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent.trim() || !el) continue;
    if (el.closest("script, style, noscript, svg, [aria-hidden='true'], .mark, .skip")) continue;
    const inHeader = !!(hd && hd.contains(el));
    if (inHeader && !withHeader) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden") continue;
    // turned words (a ribbon across a corner): their upright box takes in what is beside them
    let turned = false;
    for (let a = el; a && !turned; a = a.parentElement) {
      const t = getComputedStyle(a);
      const m = t.transform.match(/^matrix\(([^,]+), ([^,]+)/);
      turned =
        (t.rotate !== "none" && parseFloat(t.rotate) % 360 !== 0) ||
        (!!m && Math.abs(+m[2]) > 0.02);
    }
    if (turned) continue;
    let op = 1;
    for (let a = el; a; a = a.parentElement) op *= +getComputedStyle(a).opacity;
    // faded out by a parent (a closed menu, a reveal not yet run, another slide): not showing
    if (op < 0.5) continue;
    const fill = rgba(cs.webkitTextFillColor || cs.color);
    if (fill[3] === 0) {
      gradient++; // words painted with a background (background-clip: text): no single colour to compare
      continue;
    }
    const size = parseFloat(cs.fontSize);
    const weight = +cs.fontWeight;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const [ri, r] of [...range.getClientRects()].entries()) {
      if (r.width < 6 || r.height < 6) continue;
      if (r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight) continue;
      if (r.top < (inHeader ? 0 : below)) continue;
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      // covered at its middle by something else (a card sliding over, the menu sheet)
      if (!top || !(top === el || el.contains(top) || top.contains(el))) continue;
      nodes.push([n, ri]);
      lines.push({
        text: n.textContent.trim().replace(/\s+/g, " ").slice(0, 48),
        where: path(el),
        color: fill.slice(0, 3),
        alpha: fill[3] * op,
        size,
        weight,
        need: size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5,
        css: cs.color,
        // what paints behind the words, nearest first: each ancestor with a fill, its opacity
        under: (() => {
          const out = [];
          for (let a = el; a && out.length < 4; a = a.parentElement) {
            const t = getComputedStyle(a);
            const fill = t.backgroundColor !== "rgba(0, 0, 0, 0)" || t.backgroundImage !== "none";
            if (fill || +t.opacity < 1)
              out.push(
                `${a.tagName.toLowerCase()}${a.classList[0] ? "." + a.classList[0] : ""}${fill ? ` ${t.backgroundColor}${t.backgroundImage !== "none" ? " +image" : ""}` : ""}${+t.opacity < 1 ? ` op ${(+t.opacity).toFixed(2)}` : ""}`
              );
          }
          return out.join(" < ");
        })(),
        x: r.left,
        y: r.top,
        w: r.width,
        h: r.height,
      });
    }
  }
  return { lines, gradient };
}

/** Where each line found by findLines sits now. */
function whereNow() {
  return window.__kpLines.map(([n, ri]) => {
    const range = document.createRange();
    range.selectNodeContents(n);
    const r = range.getClientRects()[ri];
    return r ? [r.left, r.top, getComputedStyle(n.parentElement).color] : [NaN, NaN, ""];
  });
}

async function measureScreen(page, w, withHeader) {
  // CSS animations hold still while the screen is read and photographed twice
  const freeze = await page.addStyleTag({
    content: "*,*::before,*::after{animation-play-state:paused!important}",
  });
  await page.waitForTimeout(60);
  const { lines, gradient } = await page.evaluate(findLines, { withHeader });
  const seen = await page.screenshot({ type: "png" });
  const shown = await sharp(seen).raw().toBuffer();
  const hide = await page.addStyleTag({
    // the letters only: `color` stays, so a pill or line painted in currentColor stays in the photograph
    content: `#ks *,body *{transition:none!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;-webkit-text-stroke:0!important;caret-color:transparent!important;${halo ? "" : "text-shadow:none!important;"}} svg text{fill:transparent!important} .flock,.fireflies{visibility:hidden!important}`,
  });
  await page.waitForTimeout(250);
  const { data, info } = await sharp(await page.screenshot({ type: "png" }))
    .raw()
    .toBuffer({ resolveWithObject: true });
  const after = await page.evaluate(whereNow);
  await hide.evaluate((n) => n.remove());
  await freeze.evaluate((n) => n.remove());
  const scale = info.width / w;
  const rows = [];
  let notDrawn = 0;
  let moved = 0;
  for (const [k, l] of lines.entries()) {
    // moved by script between the readings (a panning phone screen, a carousel): not measurable here
    // (or its colour changed: a demo pressing a button)
    if (
      !(Math.abs(after[k][0] - l.x) <= 2 && Math.abs(after[k][1] - l.y) <= 2) ||
      after[k][2] !== l.css
    ) {
      moved++;
      continue;
    }
    const px = [];
    const was = [];
    let drawn = 0;
    let changed = 0;
    for (
      let y = Math.floor((l.y + l.h * 0.24) * scale);
      y < Math.floor((l.y + l.h * 0.82) * scale);
      y += 2
    )
      for (let x = Math.floor(l.x * scale); x < Math.floor((l.x + l.w) * scale); x += 3) {
        const i = (y * info.width + x) * info.channels;
        px.push([data[i], data[i + 1], data[i + 2]]);
        was.push([shown[i], shown[i + 1], shown[i + 2]]);
        const diff = Math.max(...[0, 1, 2].map((c) => Math.abs(shown[i + c] - data[i + c])));
        drawn = Math.max(drawn, diff);
        if (diff > 24) changed++;
      }
    // the words left no mark on the screen (clipped by a parent, still below their reveal): not showing
    if (!px.length || drawn < 24) {
      notDrawn++;
      continue;
    }
    // Letters cover well under two thirds of their band. When hiding them changed more than that, the
    // screen itself changed between the photographs: read the background from the first photograph
    // instead, as the pixels far from the words' own colour.
    const steady = changed / px.length < 0.65;
    let bgs = px;
    if (!steady) {
      bgs = was.filter((c) => Math.hypot(...c.map((v, j) => v - l.color[j])) > 90);
      if (bgs.length < 8) {
        notDrawn++;
        continue;
      }
    }
    bgs.sort((a, b) => lum(...a) - lum(...b));
    const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
    const [worst, bg] = [bgs[Math.floor(bgs.length * 0.1)], bgs[Math.floor(bgs.length * 0.9)]]
      .map((bg) => {
        // a see-through colour, or a faded parent, mixes the words with what is behind them
        const fg = l.color.map((c, k) => c * l.alpha + bg[k] * (1 - l.alpha));
        return [ratio(lum(...fg), lum(...bg)), bg];
      })
      .sort((a, b) => a[0] - b[0])[0];
    rows.push({
      ...l,
      worst: +worst.toFixed(2),
      fg: hex(l.color),
      bg: hex(bg),
      steady,
      cover: +(changed / px.length).toFixed(2),
    });
  }
  return { rows, gradient, notDrawn, moved, seen };
}

async function check(path, mode, sizeName) {
  const [w, h] = SIZES[sizeName];
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    isMobile: w < 700,
    hasTouch: w < 700,
    colorScheme: mode,
    // a visitor from the US, where no consent banner covers the page (lib/consent/regions.ts)
    extraHTTPHeaders: { "cf-ipcountry": "US" },
  });
  const page = await ctx.newPage();
  // read only: no form is sent and no page view is written
  await page.route("**/*", (r) =>
    ["GET", "HEAD"].includes(r.request().method()) ? r.continue() : r.abort()
  );
  if (path === "/")
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem("karman:valley-soft", "1");
        localStorage.setItem("karman-motion", "off");
      } catch {}
    });
  await page.addInitScript((m) => {
    try {
      localStorage.setItem("karman-site-theme", m);
    } catch {}
    const s = document.createElement("style");
    s.textContent =
      'nextjs-portal,[role="dialog"][aria-labelledby="replay-consent-title"]{display:none!important}';
    document.addEventListener("DOMContentLoaded", () => document.head.append(s));
  }, mode);
  for (let tries = 0; ; tries++) {
    try {
      await page.goto(base + path, { waitUntil: "load", timeout: 120000 });
      break;
    } catch (e) {
      if (tries > 3) throw e;
      await page.waitForTimeout(5000);
    }
  }
  // the valley is drawn, or this browser cannot draw it and its still picture stays (SiteValley.tsx)
  const film = await page
    .waitForSelector("#ks[data-valley='ready']", { state: "attached", timeout: 40000 })
    .then(() => true)
    .catch(() => false);
  await page.waitForTimeout(2500);
  const landed = new URL(page.url()).pathname;
  const shown = await page.evaluate(() => document.getElementById("ks")?.dataset.mode ?? null);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const byLine = new Map();
  let lines = 0;
  let gradient = 0;
  let notDrawn = 0;
  let moved = 0;
  let screens = 0;
  const crops = [];
  for (let y = 0, last = false; !last; screens++) {
    const { H, hdBottom } = await page.evaluate(() => ({
      H: document.documentElement.scrollHeight,
      hdBottom: document.querySelector(".hd")?.getBoundingClientRect().bottom ?? 0,
    }));
    const end = Math.max(0, H - h);
    if (y >= end) {
      y = end;
      last = true;
    }
    if (y > 0) {
      await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
      await page.waitForTimeout(1400);
    }
    const res = await measureScreen(page, w, y === 0);
    lines += res.rows.length;
    gradient = Math.max(gradient, res.gradient);
    notDrawn += res.notDrawn;
    moved += res.moved;
    for (const r of res.rows) {
      const key = `${r.where}|${r.text}`;
      const had = byLine.get(key);
      if (!had || r.worst < had.worst) byLine.set(key, { ...r, at: y, shot: res.seen });
    }
    // overlap each screen with the last, so a line cut by the edge is whole on one of them
    y += Math.max(200, h - Math.max(hdBottom, 0) - 118 - 80);
    if (screens > 60) break;
  }
  const all = [...byLine.values()].sort((a, b) => a.worst / a.need - b.worst / b.need);
  const fails = all.filter((r) => r.worst < r.need);
  for (const [i, f] of fails.slice(0, 8).entries()) {
    const file = `crops/${slug(path)}-${mode}-${sizeName}-${i + 1}.png`;
    const left = Math.max(0, Math.floor(f.x - 16));
    const top = Math.max(0, Math.floor(f.y - 16));
    await sharp(f.shot)
      .extract({
        left,
        top,
        width: Math.max(1, Math.min(w - left, Math.ceil(f.w + 32))),
        height: Math.max(1, Math.min(h - top, Math.ceil(f.h + 32))),
      })
      .toFile(`${out}/${file}`)
      .catch(() => {});
    f.crop = file;
  }
  await ctx.close();
  const clean = ({ shot: _shot, x: _x, y: _y, w: _w, h: _h, css: _css, ...r }) => r;
  return {
    page: path,
    landed,
    mode,
    shown,
    size: sizeName,
    film,
    sideways,
    screens,
    lines,
    distinct: all.length,
    gradient,
    notDrawn,
    moved,
    worst: all[0] ? clean(all[0]) : null,
    fails: fails.map(clean),
  };
}

const jobs = pages.flatMap((p) => modes.flatMap((m) => sizes.map((s) => [p, m, s])));
const results = [];
let next = 0;
await Promise.all(
  Array.from({ length: Math.min(concurrency, jobs.length) }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      try {
        const r = await check(...job);
        results.push(r);
        console.log(
          `${r.fails.length ? "FAIL" : "ok  "} ${job.join(" ")}: worst ${r.worst?.worst ?? "-"} (need ${r.worst?.need ?? "-"}), ${r.fails.length} under AA, ${r.distinct} lines (${r.moved} moving, ${r.notDrawn} not drawn)`
        );
      } catch (e) {
        results.push({ page: job[0], mode: job[1], size: job[2], error: String(e).slice(0, 300) });
        console.log(`ERR  ${job.join(" ")}: ${String(e).slice(0, 200)}`);
      }
    }
  })
);
await browser.close();

// the report: one row a page, one cell a mode and size
const key = (r) => `${r.page} ${r.mode} ${r.size}`;
const at = new Map(results.map((r) => [key(r), r]));
const cell = (r) => {
  if (!r) return "not run";
  if (r.error) return "error";
  if (!r.worst) return "no text found";
  const w = r.worst;
  return `${r.fails.length ? "**FAIL**" : "pass"} ${w.worst} (needs ${w.need})${r.fails.length ? `, ${r.fails.length} lines under` : ""}`;
};
const combos = modes.flatMap((m) => sizes.map((s) => [m, s]));
const md = [
  `### Text contrast on the real pixels (${halo ? "glows counted" : "glows removed"})`,
  "",
  "Worst line per page, mode and width: measured ratio, and the ratio that line needs (4.5, or 3 for large text).",
  "",
  `| Page | ${combos.map(([m, s]) => `${m} ${s === "desk" ? "1440" : "390"}`).join(" | ")} |`,
  `|---|${combos.map(() => "---").join("|")}|`,
  ...pages.map((p) => {
    const landed = results.find((r) => r.page === p && r.landed && r.landed !== p)?.landed;
    return `| ${p}${landed ? ` (lands on ${landed})` : ""} | ${combos.map(([m, s]) => cell(at.get(`${p} ${m} ${s}`))).join(" | ")} |`;
  }),
  "",
];
const failing = results.filter((r) => r.fails?.length);
if (failing.length) {
  md.push(
    "#### Lines under AA",
    "",
    "| Page | Mode | Width | Ratio | Needs | Size | Text | Colour on | Element |"
  );
  md.push("|---|---|---|---|---|---|---|---|---|");
  for (const r of failing)
    for (const f of r.fails)
      md.push(
        `| ${r.page} | ${r.mode} | ${r.size === "desk" ? 1440 : 390} | ${f.worst} | ${f.need} | ${f.size}px ${f.weight} | ${f.text.replaceAll("|", "/")} | ${f.fg} on ${f.bg}${f.steady ? "" : " (read from the first photograph)"} | \`${f.where}\` |`
      );
  md.push("", "<details><summary>What paints behind each line under AA</summary>", "");
  for (const r of failing)
    for (const f of r.fails)
      md.push(
        `- ${r.page} ${r.mode} ${r.size} "${f.text.slice(0, 30)}": ${f.under || "nothing (the film)"}`
      );
  md.push("", "</details>", "");
}
const odd = results.filter((r) => r.error || r.film === false || r.sideways > 0 || r.gradient);
for (const r of odd)
  md.push(
    `- ${r.page} ${r.mode} ${r.size}: ${[
      r.error && `error: ${r.error}`,
      r.film === false && "the background film never drew",
      r.sideways > 0 && `${r.sideways}px sideways scroll`,
      r.gradient && `${r.gradient} gradient-painted lines not measured`,
    ]
      .filter(Boolean)
      .join("; ")}`
  );
writeFileSync(`${out}/contrast.json`, JSON.stringify(results, null, 2));
writeFileSync(`${out}/contrast.md`, md.join("\n") + "\n");
console.log(`\n${md.join("\n")}\n`);
console.log(`\n${failing.length} of ${results.length} page views have lines under AA`);
