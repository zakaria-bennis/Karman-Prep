// Draws the pictures: node prototypes/launch/seo/shoot.mjs
// Takes the live public pages, puts the proposed line in, and sets "now" and "new" side by side. Changes nothing live.
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAGES } from "./words.mjs";

const { chromium } = createRequire("/opt/node22/lib/node_modules/")("playwright");
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "pictures");
const SITE = "https://karmanprep.com";
const SIZES = {
  laptop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const browser = await chromium.launch();
const now = {};

async function board(name, width, html) {
  const p = await browser.newPage({ viewport: { width, height: 400 }, deviceScaleFactor: 2 });
  await p.setContent(html, { waitUntil: "load" });
  await p.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 82, fullPage: true });
  await p.close();
}

const SHEET = `body{margin:0;padding:28px;background:#fff;color:#1d1d24;font:600 26px/1.3 system-ui,sans-serif}
  .pair{display:flex;gap:28px}.pair.down{flex-direction:column}figure{margin:0}figcaption{margin:0 0 12px}img{display:block}`;

async function page(p, size) {
  const ctx = await browser.newContext({ ...SIZES[size], colorScheme: "light" });
  const g = await ctx.newPage();
  await g.goto(SITE + p.path, { waitUntil: "load" });
  await g.waitForTimeout(4000);
  if (size === "laptop")
    now[p.path] = await g.evaluate(() => ({
      title: document.title,
      text: document.querySelector('meta[name="description"]').content,
    }));
  const before = await g.screenshot({ type: "jpeg", quality: 88 });
  const seen = await g.evaluate(({ line, replaces }) => {
    const h1 = document.querySelector("h1");
    let el = replaces && h1.parentElement.querySelector(".lede");
    if (replaces && !el) throw new Error("no line to replace");
    if (!el) {
      el = document.createElement("p");
      el.className = "lede";
      h1.after(el);
      if (getComputedStyle(h1).textAlign === "center")
        el.style.cssText = "text-align:center;margin-inline:auto;max-width:62ch;text-wrap:balance";
    }
    el.textContent = line;
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, size: getComputedStyle(el).fontSize, over: document.documentElement.scrollWidth - innerWidth };
  }, p);
  await g.waitForTimeout(500);
  const after = await g.screenshot({ type: "jpeg", quality: 88 });
  await ctx.close();
  console.log(p.path, size, JSON.stringify(seen));
  const w = SIZES[size].viewport.width;
  const fig = (label, b) =>
    `<figure><figcaption>${label}</figcaption><img width="${w}" src="data:image/jpeg;base64,${b.toString("base64")}"></figure>`;
  await board(`${p.path.slice(1)}-${size}`, size === "laptop" ? w + 56 : w * 2 + 84,
    `<style>${SHEET}</style><div class="pair ${size === "laptop" ? "down" : ""}">${fig("Now", before)}${fig("New", after)}</div>`);
}

await Promise.all(PAGES.flatMap((p) => Object.keys(SIZES).map((s) => page(p, s))));

const icon = await (await fetch(`${SITE}/brand/icon-192.png`)).arrayBuffer();
const ICON = `data:image/png;base64,${Buffer.from(icon).toString("base64")}`;
const result = (p, r) => `<div class="r"><div class="s"><img src="${ICON}" width="28" height="28"><span><b>Karman Prep</b><i>https://karmanprep.com › ${p.path.slice(1)}</i></span></div>
  <div class="t">${esc(r.title)}</div><div class="d">${esc(r.text)}</div></div>`;
for (const size of ["laptop", "phone"]) {
  const phone = size === "phone";
  const w = phone ? 390 : 680;
  const rows = PAGES.map((p) => {
    const old = now[p.path];
    const next = { title: p.title ?? old.title, text: p.text ?? old.text };
    const same = next.title === old.title && next.text === old.text;
    const head = `<h2>When someone types “${p.search}”</h2>`;
    return same
      ? `<section>${head}<div class="pair"><div><h3>Already right, no change</h3>${result(p, old)}</div></div></section>`
      : `<section>${head}<div class="pair"><div><h3>Now</h3>${result(p, old)}</div><div><h3>New</h3>${result(p, next)}</div></div></section>`;
  }).join("");
  await board(`google-${size}`, w * 2 + 90, `<style>body{margin:0;padding:30px;background:#fff;color:#1f1f1f;font:14px/1.58 Arial,sans-serif}
    section+section{margin-top:44px}h2{font-size:20px;line-height:1.3;margin:0 0 16px}h3{font-size:15px;margin:0 0 10px;color:#4d5156}
    .pair{display:flex;gap:30px}.pair>div{width:${w}px}.r{box-sizing:border-box;${phone ? "border:1px solid #dadce0;border-radius:16px;padding:16px" : "max-width:600px"}}
    .s{display:flex;gap:12px;align-items:center}.s img{border-radius:50%}.s b,.s i{display:block;font-weight:400;font-style:normal;line-height:1.35}.s i{font-size:12px;color:#4d5156}
    .t{color:#1a0dab;font-size:20px;line-height:1.3;margin:7px 0 4px}.d{color:#474747}</style>${rows}`);
}
await browser.close();
