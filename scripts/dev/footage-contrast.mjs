// Text contrast on the filmed descent (components/footage, 2026-12-08), measured on the real pixels at nine
// points down a page (on the home page: space or the upper air, the sea of cloud, inside the cloud, the
// valley, the footer), or once for a portal page (under /dashboard, /tutor, /school, /admin), which does
// not travel. Light mode: end the address with #light. Same method as home-journey-check.mjs: every
// line of text on the screen is found, the words are hidden, the screen is photographed, and each line's
// colour is compared with the darkest and the lightest tenth of the pixels under it.
//
//   node scripts/dev/footage-contrast.mjs --base http://localhost:3000 --urls "/,/#light,/pricing" [--sizes desk,phone]
import { chromium } from "playwright";
import sharp from "sharp";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const base = arg("base", "http://localhost:3000");
const urls = arg("urls", "").split(",").filter(Boolean);
const SIZES = { desk: [1440, 900], phone: [390, 844] };
const sizes = arg("sizes", "desk,phone").split(",");
const MOMENTS = Object.fromEntries(
  [0, 0.12, 0.25, 0.37, 0.5, 0.62, 0.75, 0.87, 1].map((f) => [`${f * 100}%`, f])
);
const gpu = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"];
const browser = await chromium.launch({ channel: "chrome", args: gpu });
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

async function measure(page, w) {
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
      if (cs.visibility === "hidden") continue;
      // skip text that is not really showing: faded out by a parent (a carousel's other slides, a
      // closed menu), or covered by something else at its middle
      let op = 1;
      for (let a = el; a; a = a.parentElement) op *= +getComputedStyle(a).opacity;
      if (op < 0.5) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const size = parseFloat(cs.fontSize);
      // "rgb(r g b / a)" counts 0 to 255; the newer "color(srgb r g b / a)" counts 0 to 1
      const nums = cs.color.match(/[\d.]+/g).map(Number);
      const c = cs.color.startsWith("color(")
        ? [...nums.slice(0, 3).map((v) => v * 255), ...nums.slice(3)]
        : nums;
      for (const r of range.getClientRects()) {
        if (r.width < 6 || r.height < 6 || r.top < 0 || r.bottom > innerHeight) continue;
        const top = document.elementFromPoint(
          Math.min(innerWidth - 1, r.left + Math.min(r.width, innerWidth) / 2),
          r.top + r.height / 2
        );
        if (!top || !(top === el || el.contains(top) || top.contains(el))) continue;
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
  const hide = await page.addStyleTag({
    content:
      "body *{transition:none!important;color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;-webkit-text-stroke:0!important;text-shadow:none!important;caret-color:transparent!important} svg text{fill:transparent!important}",
  });
  await page.waitForTimeout(300);
  const { data, info } = await sharp(await page.screenshot({ type: "png" }))
    .raw()
    .toBuffer({ resolveWithObject: true });
  await hide.evaluate((n) => n.remove());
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
        const fg = l.color.map((c, k) => c * l.alpha + bg[k] * (1 - l.alpha));
        return ratio(lum(...fg), lum(...bg));
      })
    );
    rows.push({ text: l.text, size: l.size, need: l.need, worst: +worst.toFixed(2) });
  }
  const body = rows.filter((r) => r.size >= 14 && r.size < 24).sort((a, b) => a.worst - b.worst);
  const head = rows.filter((r) => r.size >= 24).sort((a, b) => a.worst - b.worst);
  const under = rows.filter((r) => r.worst < r.need).sort((a, b) => a.worst - b.worst);
  return {
    lines: rows.length,
    headWorst: head[0] ? `${head[0].worst} "${head[0].text}"` : null,
    bodyWorst: body[0] ? `${body[0].worst} "${body[0].text}"` : null,
    underAA: under.length,
    under: under.slice(0, 4).map((r) => `${r.worst}<${r.need} ${r.size}px "${r.text}"`),
  };
}

for (const url of urls) {
  for (const size of sizes) {
    const [w, h] = SIZES[size];
    const mode = url.endsWith("#light") ? "light" : "dark";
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
        sessionStorage.setItem("karman:claim-seen", "1");
        localStorage.setItem("karman-site-theme", m);
        // the portals keep their own switch (lib/themes/portal-mode.ts)
        localStorage.setItem("karman-portal-mode", m);
      } catch {}
      const s = document.createElement("style");
      s.textContent =
        'nextjs-portal,[role="dialog"][aria-labelledby="replay-consent-title"],[aria-label*="cookie" i]{display:none!important}';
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
    // time for every frame of the film to arrive (about 6 s on a phone connection)
    await page.waitForTimeout(9000);
    await page.waitForTimeout(1500);
    const later = page.getByText("Later", { exact: true }).first();
    if (await later.count()) {
      await later.click().catch(() => {});
      await page.waitForTimeout(1500); // let the card finish leaving before measuring
    }
    const travels = !/^\/(dashboard|tutor|school|admin)/.test(url);
    const at = travels ? MOMENTS : { rest: null };
    for (const [name, p] of Object.entries(at)) {
      if (p !== null) {
        await page.evaluate(
          (f) =>
            scrollTo({
              top: Math.round((document.documentElement.scrollHeight - innerHeight) * f),
              behavior: "instant",
            }),
          p
        );
        await page.waitForTimeout(1400);
      }
      // the mode the page really shows, so a light reading is never a dark page by mistake
      const shown = await page.evaluate(
        () =>
          document.documentElement.dataset.kpMode ??
          document.getElementById("ks")?.dataset.mode ??
          null
      );
      console.log(
        JSON.stringify({ url, size: `${w}x${h}`, at: name, shown, ...(await measure(page, w)) })
      );
    }
    await ctx.close();
  }
}
await browser.close();
