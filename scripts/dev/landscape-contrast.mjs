// Measures the words on the landscape's pages against the real pixels behind them, in one chosen moment of the valley, so
// two versions of the land can be compared line by line (home-journey-check.mjs reads the home page live).
//   npm run dev:next   (in another terminal), then:
//   node scripts/dev/landscape-contrast.mjs out.json [--size laptop|phone] [--scheme dark|light] [--url /pricing] [--foot]
// --foot: the footer's words over the lake, in place of the page above them.
// Works without a graphics card. PW_CHROME: a Chrome to use in place of Playwright's own. BASE: the site's address.
import { chromium } from "playwright";
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const base = process.env.BASE ?? "http://localhost:3000";
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const PAGES = ["/", "/pricing", "/guarantee", "/faq", "/about"];
const SIZES = { laptop: [1440, 900], phone: [390, 844], narrow: [320, 640], wide: [430, 932] };
/** engine.ts: where the home page's lake lies on the route, and how much of a screen the way down takes. */
const LAKE_AT = 0.9;
const WAY_DOWN = 0.95;
const lum = (r, g, b) => {
  const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

const browser = await chromium.launch({
  executablePath: process.env.PW_CHROME || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const foot = process.argv.includes("--foot");
const found = {};
for (const [size, [width, height]] of Object.entries(SIZES))
  for (const scheme of ["dark", "light"])
    for (const url of PAGES) {
      if (arg("size") && arg("size") !== size) continue;
      if (arg("scheme") && arg("scheme") !== scheme) continue;
      if (arg("url") && arg("url") !== url) continue;
      const context = await browser.newContext({
        viewport: { width, height },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      await page.addInitScript((m) => {
        localStorage.setItem("karman-site-theme", m);
        sessionStorage.setItem("karman:valley-soft", "1");
        sessionStorage.setItem("karman:intro-seen", "1");
        addEventListener("DOMContentLoaded", () => {
          const s = document.createElement("style");
          s.textContent =
            'nextjs-portal,.cookie,[data-cookie],[role="dialog"]{display:none!important}html{scroll-behavior:auto!important}';
          document.head.append(s);
        });
      }, scheme);
      await page.goto(base + url, { waitUntil: "load", timeout: 120_000 });
      await page.waitForSelector('#ks[data-valley="ready"]', {
        state: "attached",
        timeout: 200_000,
      });
      const lines = [];
      const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      /* down to where the footer's lake begins; its words are measured with the lake itself */
      const last = foot ? end : Math.max(0, end - WAY_DOWN * height);
      if (foot) {
        await page.evaluate((y) => {
          scrollTo(0, y);
          window.__flight(null, 0, 0, 60_000);
        }, end);
        await page.waitForFunction(
          () => document.getElementById("ks").dataset.lake === "up",
          null,
          { timeout: 240_000 }
        );
      }
      for (let y = foot ? end : 0; y <= last; y += height * 0.8) {
        if (foot)
          await page.evaluate(
            ([p, night]) => window.__flight(p, night, 40, 500_000, 1),
            [url === "/" ? LAKE_AT : 0, scheme === "dark" ? 1 : 0]
          );
        else
          await page.evaluate(
            ([y, url, night, lake, way]) => {
              scrollTo(0, y);
              const max = document.documentElement.scrollHeight - innerHeight;
              const p = lake * Math.min(1, y / (max - way * innerHeight));
              if (url === "/" || y === 0) window.__flight(url === "/" ? p : 0, night, 40, 500_000);
            },
            [y, url, scheme === "dark" ? 1 : 0, LAKE_AT, WAY_DOWN]
          );
        await page.waitForTimeout(700);
        const seen = await page.evaluate(
          (root) => {
            const out = [];
            const under = document.querySelector(".hd")?.getBoundingClientRect().bottom ?? 0;
            const walker = document.createTreeWalker(
              document.querySelector(root) ?? document.body,
              NodeFilter.SHOW_TEXT
            );
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
              const el = n.parentElement;
              if (!n.textContent.trim() || !el.offsetParent) continue;
              if (el.closest(".btn, .chat-q, .txt, .sr, [hidden], button, script, style")) continue;
              const range = document.createRange();
              range.selectNodeContents(n);
              const cs = getComputedStyle(el);
              const px = parseFloat(cs.fontSize);
              for (const r of range.getClientRects()) {
                if (r.width < 8 || r.top < under + 54 || r.bottom > innerHeight) continue;
                if (r.left < 0 || r.right > innerWidth) continue;
                out.push({
                  text: n.textContent.trim().slice(0, 32),
                  color: cs.color
                    .match(/[\d.]+/g)
                    .slice(0, 3)
                    .map((v) => (cs.color.startsWith("color(") ? +v * 255 : +v)),
                  need: px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5,
                  x: r.left,
                  y: r.top,
                  w: r.width,
                  h: r.height,
                });
              }
            }
            return out;
          },
          foot ? ".ft" : "#main"
        );
        const hide = await page.addStyleTag({
          content:
            "#main *,.ft *{color:transparent!important;text-decoration-color:transparent!important;} .flock,.fireflies{visibility:hidden}",
        });
        await page.waitForTimeout(150);
        const { data, info } = await sharp(await page.screenshot({ type: "png", timeout: 120_000 }))
          .raw()
          .toBuffer({ resolveWithObject: true });
        await hide.evaluate((el) => el.remove());
        for (const l of seen) {
          const ls = [];
          for (let v = Math.floor(l.y + l.h * 0.24); v < l.y + l.h * 0.82; v += 2)
            for (let u = Math.floor(l.x); u < l.x + l.w; u += 3) {
              const i = (v * info.width + u) * info.channels;
              ls.push(lum(data[i], data[i + 1], data[i + 2]));
            }
          ls.sort((a, b) => a - b);
          const fg = lum(...l.color);
          const ratio = Math.min(
            ...[0.1, 0.9].map((q) => {
              const bg = ls[Math.floor(ls.length * q)];
              return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
            })
          );
          lines.push({
            at: Math.round(y),
            text: l.text,
            need: l.need,
            ratio: +ratio.toFixed(2),
          });
        }
      }
      const low = lines.filter((l) => l.ratio < l.need);
      const key = `${url} ${size} ${scheme}`;
      found[key] = lines;
      console.log(`${key}: ${lines.length} lines, ${low.length} under`);
      for (const l of low) console.log(`   ${l.ratio} < ${l.need} at ${l.at}: ${l.text}`);
      await context.close();
    }
writeFileSync(process.argv[2], JSON.stringify(found));
await browser.close();
