// Text contrast for the background options round (/dev/backdrops, 2026-12-05), measured on the real
// pixels: every line of text on the screen is found, the words are hidden, the screen is photographed,
// and each line's colour is compared with the darkest and the lightest tenth of the pixels under it
// (the method of home-journey-check.mjs). Reports, per page and size: the worst line of body text, the
// smallest label and its worst contrast, and how many lines fall under the WCAG AA need.
//
//   node scripts/dev/backdrops-contrast.mjs --base http://localhost:3463 --urls "<url>,<url>"
import { chromium } from "playwright";
import sharp from "sharp";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const base = arg("base", "http://localhost:3463");
const urls = arg("urls", "").split(",").filter(Boolean);
const gpu = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"];
const browser = await chromium.launch({ channel: "chrome", args: gpu });
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

for (const url of urls) {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ]) {
    const mode = url.includes("mode=light") ? "light" : "dark";
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      isMobile: w < 700,
      hasTouch: w < 700,
      colorScheme: mode,
    });
    const page = await ctx.newPage();
    await page.route("**/*", (r) =>
      ["GET", "HEAD"].includes(r.request().method()) ? r.continue() : r.abort()
    );
    await page.addInitScript((m) => {
      try {
        localStorage.setItem("karman-site-theme", m);
        sessionStorage.setItem("karman:claim-seen", "1");
      } catch {}
      const s = document.createElement("style");
      s.textContent =
        'nextjs-portal,[role="dialog"][aria-labelledby="replay-consent-title"]{display:none!important}';
      document.addEventListener("DOMContentLoaded", () => document.head.append(s));
    }, mode);
    for (let tries = 0; ; tries++) {
      try {
        await page.goto(base + url, { waitUntil: "load", timeout: 300000 });
        break;
      } catch (e) {
        if (tries > 18) throw e;
        await page.waitForTimeout(10000);
      }
    }
    await page.waitForTimeout(3000);
    const later = page.getByText("Later", { exact: true }).first();
    if (await later.count()) await later.click().catch(() => {});
    await page.waitForTimeout(4000);
    const lines = await page.evaluate(() => {
      const out = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (
          !n.textContent.trim() ||
          !el ||
          el.closest("script, style, noscript, [aria-hidden='true']")
        )
          continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || +cs.opacity === 0) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const size = parseFloat(cs.fontSize);
        const c = cs.color.match(/[\d.]+/g).map(Number);
        for (const r of range.getClientRects()) {
          if (r.width < 6 || r.height < 6 || r.top < 0 || r.bottom > innerHeight) continue;
          out.push({
            text: n.textContent.trim().slice(0, 30),
            color: c.slice(0, 3),
            alpha: c.length > 3 ? c[3] : 1,
            size,
            need: size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5,
            x: Math.max(0, r.left),
            y: r.top,
            w: Math.min(innerWidth - r.left, r.width),
            h: r.height,
          });
        }
      }
      return out;
    });
    await page.addStyleTag({
      content:
        "body *{color:transparent!important;text-decoration-color:transparent!important;-webkit-text-stroke:0!important;text-shadow:none!important;caret-color:transparent!important} svg text{fill:transparent!important}",
    });
    await page.waitForTimeout(300);
    const { data, info } = await sharp(await page.screenshot({ type: "png" }))
      .raw()
      .toBuffer({ resolveWithObject: true });
    const scale = info.width / w;
    const rows = [];
    for (const l of lines) {
      const px = [];
      for (
        let y = Math.floor((l.y + l.h * 0.24) * scale);
        y < Math.floor((l.y + l.h * 0.82) * scale);
        y += 2
      )
        for (let x = Math.floor(l.x * scale); x < Math.floor((l.x + l.w) * scale); x += 3) {
          const i = (y * info.width + x) * info.channels;
          px.push([data[i], data[i + 1], data[i + 2]]);
        }
      if (!px.length) continue;
      px.sort((a, b) => lum(...a) - lum(...b));
      const worst = Math.min(
        ...[px[Math.floor(px.length * 0.1)], px[Math.floor(px.length * 0.9)]].map((bg) => {
          /* a see-through text colour is mixed with what is under it */
          const fg = l.color.map((c, k) => c * l.alpha + bg[k] * (1 - l.alpha));
          return ratio(lum(...fg), lum(...bg));
        })
      );
      rows.push({ text: l.text, size: l.size, need: l.need, worst: +worst.toFixed(2) });
    }
    const body = rows.filter((r) => r.size >= 14 && r.size < 24).sort((a, b) => a.worst - b.worst);
    const smallest = Math.min(...rows.map((r) => r.size));
    const labels = rows.filter((r) => r.size === smallest).sort((a, b) => a.worst - b.worst);
    const under = rows.filter((r) => r.worst < r.need);
    console.log(
      JSON.stringify({
        url,
        size: `${w}x${h}`,
        lines: rows.length,
        bodyWorst: body[0] ?? null,
        smallestLabel: labels[0] ?? null,
        underAA: under.length,
        underList: under
          .sort((a, b) => a.worst - b.worst)
          .slice(0, 6)
          .map((r) => `${r.worst} < ${r.need} (${r.size}px) "${r.text}"`),
      })
    );
    await ctx.close();
  }
}
await browser.close();
