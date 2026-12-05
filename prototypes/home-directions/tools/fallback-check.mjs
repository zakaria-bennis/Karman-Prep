// Compares the preview home page's fly-in move in two paths at the same scroll positions: the browser's own
// scroll-driven CSS, and the script fallback for Safari before 26 (forced with ?nosdt, dev only). Prints each
// path's scroll position and the opacity of every moving element, and the largest difference. It also checks
// the top bar: no heading or line may still show (seen opacity over 0.01) with any part of it above 96px.
//   node tools/fallback-check.mjs [phone|desk]
import { createRequire } from "module";
import path from "path";
const require = createRequire(path.resolve("../../package.json"));
const { chromium } = require("playwright");

const kind = process.argv[2] ?? "phone";
const size = kind === "phone" ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--ignore-gpu-blocklist"] });
async function read(query) {
  const ctx = await browser.newContext({ viewport: size, isMobile: kind === "phone", hasTouch: kind === "phone" });
  await ctx.route(/\/api\/(track|consent)/, (r) => r.fulfill({ status: 204, body: "" }));
  const page = await ctx.newPage();
  /* skip the first-visit sunrise, so the page scrolls at once */
  await page.addInitScript(() => sessionStorage.setItem("karman:pv-sunrise", "1"));
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  await page.goto(`http://localhost:3311/preview/home${query}`, { waitUntil: "load", timeout: 180000 });
  await page.waitForTimeout(3000);
  const rows = await page.evaluate(async () => {
    const fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const els = [...document.querySelectorAll(".fly, :is(.pv-block, .inner, .pv-sheet).fly :is(h2, h3)")];
    const words = els.filter((e) => !e.matches(".pv-block, .inner, .pv-sheet"));
    const main = document.getElementById("main");
    const seen = (e) => {
      let o = 1;
      for (let n = e; n && n !== main; n = n.parentElement) o *= +getComputedStyle(n).opacity;
      return o;
    };
    const hits = [];
    const max = document.documentElement.scrollHeight - innerHeight;
    const out = [];
    for (let k = 0.1; k < 0.995; k += 0.005) {
      scrollTo({ top: max * k, behavior: "instant" });
      dispatchEvent(new Event("scroll"));
      await fr();
      await fr();
      for (const e of words) {
        const o = seen(e);
        const t = e.getBoundingClientRect().top;
        if (t < 96 && o > 0.01 && e.getBoundingClientRect().bottom > 0)
          hits.push(`${Math.round(scrollY)} ${e.id || e.tagName + "." + e.className} top ${Math.round(t)} seen ${o.toFixed(2)}`);
      }
      /* what the visitor sees: each element's opacity times its parents' */
      out.push([Math.round(scrollY), ...els.map((e) => +seen(e).toFixed(2))]);
    }
    return {
      out,
      hits,
      sdt: CSS.supports("animation-timeline: view()"),
      js: document.getElementById("ks").classList.contains("pv-nosdt"),
    };
  });
  await ctx.close();
  return rows;
}
const a = await read("");
const b = await read("?nosdt");
let worst = 0;
a.out.forEach((row, i) => {
  const d = Math.max(...row.slice(1).map((v, j) => Math.abs(v - b.out[i][j + 1])));
  worst = Math.max(worst, d);
  if (d > 0.02) console.log(`${String(i).padStart(3)} css ${row.join(" ")}\n    js  ${b.out[i].join(" ")}  diff ${d.toFixed(2)}`);
});
for (const [name, r] of [["css", a], ["js", b]])
  console.log(`${name} path: ${r.hits.length} times a word showed under the top bar`, r.hits.slice(0, 12));
console.log(`${kind}: css path native=${a.sdt}; js path forced=${b.js}; largest opacity difference ${worst.toFixed(2)}`);
await browser.close();
