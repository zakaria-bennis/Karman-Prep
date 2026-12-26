// Looks at the museum on the running dev server (BASE, http://localhost:3372), on this computer's graphics card.
//
//   node scripts/dev/museum/page.mjs look <folder> <day|dusk> <WxH> <stop[@seconds] ...>   the hall by itself
//   node scripts/dev/museum/page.mjs page <folder> <day|dusk> <WxH> <stop ...>             with its words
//   node scripts/dev/museum/page.mjs stills                    makes the photographs in public/gallery
//   node scripts/dev/museum/page.mjs scroll <day|dusk> <WxH>   how the walk answers the wheel, and how fast it draws
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE ?? "http://localhost:3372";
const [what, ...args] = process.argv.slice(2);
const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});

async function visit(mode, size) {
  const [width, height] = size.split("x").map(Number);
  const phone = width < 700;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: phone ? 3 : 1,
    isMobile: phone,
    hasTouch: phone,
    colorScheme: mode === "dusk" ? "dark" : "light",
  });
  await context.addCookies([{ name: "karman_replay_consent", value: "no", url: BASE }]);
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 300)));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("/gallery/")) console.log(r.status(), r.url());
  });
  await page.addInitScript(
    (m) => {
      localStorage.setItem("karman-site-theme", m);
    },
    mode === "dusk" ? "dark" : "light"
  );
  await page.goto(`${BASE}/research`, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForFunction(
    () => document.getElementById("ks")?.dataset.gallery === "ready",
    null,
    {
      timeout: 60_000,
    }
  );
  return page;
}
const bare = (page) =>
  page.addStyleTag({ content: ".hd,.gl-pin,.gl-week,.gl-rail,.theme,.kc{display:none!important}" });

/** Draws one exact moment, once everything in it has loaded. */
async function hold(page, p, mode, seconds = 99, room) {
  const draw = () =>
    page.evaluate((a) => window.__walk(...a), [p, mode === "day" ? 1 : 0, seconds, room]);
  const end = Date.now() + 25_000;
  while (!(await draw()) && Date.now() < end) await page.waitForTimeout(150);
  await draw();
}

if (what === "look" || what === "page") {
  const [out, mode, size, ...stops] = args;
  const page = await visit(mode, size);
  if (what === "look") await bare(page);
  for (const s of stops) {
    const [p, sec = "99"] = s.split("@");
    await hold(page, Number(p), mode, Number(sec));
    await page.waitForTimeout(what === "page" ? 250 : 0);
    const path = `${out}/${what}-${mode}-${size.split("x")[0]}-${s}.jpg`;
    await page.screenshot({ path, quality: 92, type: "jpeg" });
  }
}

if (what === "stills") {
  const keys = ["retrieval", "spacing", "review", "mixed", "feedback", "tutoring", "steps", "ai"];
  const shoot = async (page, name, quality) => {
    const png = `/tmp/museum-${name}.png`;
    await page.screenshot({ path: png });
    execFileSync("cwebp", [
      "-quiet",
      "-q",
      String(quality),
      png,
      "-o",
      `public/gallery/${name}.webp`,
    ]);
  };
  for (const mode of ["day", "dusk"]) {
    let page = await visit(mode, "960x960");
    await bare(page);
    for (const [i, key] of keys.entries()) {
      await hold(page, i + 1, mode, 99, [0.02, 0.98]);
      await shoot(page, `still-${key}-${mode}`, 80);
    }
    await page.context().close();
    page = await visit(mode, "1600x1000");
    await bare(page);
    await hold(page, 0, mode);
    await shoot(page, `open-${mode}`, 60);
    await page.context().close();
  }
}

if (what === "scroll") {
  const [mode, size] = args;
  const page = await visit(mode, size);
  await page.waitForTimeout(6000);
  await page.mouse.move(700, 400);
  await page.evaluate(() => {
    const log = (window.__log = []);
    let last = performance.now();
    const on = (t) => {
      log.push([Math.round(t), Math.round(scrollY), +(t - last).toFixed(1)]);
      last = t;
      window.__raf = requestAnimationFrame(on);
    };
    requestAnimationFrame(on);
  });
  // a steady wheel for a full lap and a half, then a strong flick back
  for (let i = 0; i < 260; i++) {
    await page.mouse.wheel(0, 60);
    await page.waitForTimeout(16);
  }
  for (let i = 0; i < 60; i++) {
    await page.mouse.wheel(0, -240);
    await page.waitForTimeout(16);
  }
  const log = await page.evaluate(() => (cancelAnimationFrame(window.__raf), window.__log));
  const gaps = log
    .slice(5)
    .map((l) => l[2])
    .sort((a, b) => a - b);
  const part = (q) => gaps[Math.floor(gaps.length * q)];
  console.log(
    `frames ${gaps.length}, ms between them: middle ${part(0.5)}, 95% ${part(0.95)}, 99% ${part(0.99)}, worst ${gaps.at(-1)}`
  );
  console.log(
    "scrolled",
    log[0][1],
    "to",
    Math.max(...log.map((l) => l[1])),
    "and back to",
    log.at(-1)[1]
  );
  const before = await page.evaluate(() => [
    scrollY,
    document.querySelector(".gl-pin:not([data-off]) h2, .gl-pin:not([data-off]) h1")?.textContent,
  ]);
  await page.waitForTimeout(1500);
  console.log(
    "at rest",
    before,
    await page.evaluate(() => [
      scrollY,
      document.querySelector(".gl-pin:not([data-off]) h2, .gl-pin:not([data-off]) h1")?.textContent,
    ])
  );
}
await browser.close();
