// Pictures of the article as a reader sees it, one screen after another; and the words' contrast on the real pixels.
import { createRequire } from "node:module";
const { chromium } = createRequire("/Users/zakariabennis/Karman-Prep/package.json")("@playwright/test");
const S = "/private/tmp/claude-501/s/907851727570/scratchpad/mock/georgia-article/";
const b = await chromium.launch(); const modes = (process.argv[2] ?? "light").split(",");
for (const [n, w, h, s] of [["laptop", 1440, 900, 1.25], ["phone", 390, 844, 2]]) for (const m of modes) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s });
  await p.goto("file://" + S + "index.html?mode=" + m); await p.waitForTimeout(400);
  const H = await p.evaluate(() => document.documentElement.scrollHeight), wide = await p.evaluate(() => document.documentElement.scrollWidth);
  let i = 0, worst = [];
  for (let y = 0; ; y += h - 90) { const at = Math.min(y, H - h); await p.evaluate((v) => scrollTo(0, v), at); await p.waitForTimeout(120);
    await p.screenshot({ path: `${S}../ga-${n}-${m}-${i++}.png` });
    const lines = await p.evaluate(() => { const out = [], it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (it.nextNode()) { const t = it.currentNode; if (!t.data.trim() || t.parentElement.closest("svg")) continue; const r = document.createRange(); r.selectNodeContents(t); const c = getComputedStyle(t.parentElement), z = parseFloat(c.fontSize);
        for (const q of r.getClientRects()) if (q.width > 3 && q.top > 0 && q.bottom < innerHeight) out.push({ t: t.data.trim().slice(0, 30), x: q.x, y: q.y, w: q.width, h: q.height, c: c.color, need: z >= 24 || (z >= 18.66 && +c.fontWeight >= 700) ? 3 : 4.5 }); } return out; });
    await p.evaluate(() => { document.body.classList.add("hid"); if (!window.st) { window.st = document.createElement("style"); st.textContent = ".hid *{-webkit-text-fill-color:transparent!important}"; document.head.append(st); } });
    const img = (await p.screenshot({ scale: "css" })).toString("base64"); await p.evaluate(() => document.body.classList.remove("hid"));
    worst.push(...await p.evaluate(async ({ img, lines }) => { const im = new Image(); im.src = "data:image/png;base64," + img; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), L = (r, g, b) => 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      return lines.map((l) => { const [r, q, z] = l.c.match(/[\d.]+/g).map(Number), T = L(r, q, z), d = g.getImageData(l.x, l.y, l.w, l.h).data, a = []; for (let j = 0; j < d.length; j += 4) { const B = L(d[j], d[j + 1], d[j + 2]); a.push((Math.max(T, B) + 0.05) / (Math.min(T, B) + 0.05)); } a.sort((x, y) => x - y); return { t: l.t, need: l.need, low: a[Math.floor(a.length * 0.02)] }; }); }, { img, lines }));
    if (at === H - h) break; }
  worst.sort((x, y) => x.low / x.need - y.low / y.need);
  console.log(n, m, "length", H, "sideways", wide > w, "screens", i, "| weakest:", worst.slice(0, 4).map((r) => `${r.t} ${r.low.toFixed(1)} of ${r.need}`).join("; "));
}
await b.close();
