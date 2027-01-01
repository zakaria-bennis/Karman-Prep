// Looks at the museum on the running dev server (BASE, http://localhost:3372), on this computer's graphics card. A cloud
// computer has none: there the processor draws it, slowly, so how fast it runs is only worth reading on a Mac.
//
//   node scripts/dev/museum/page.mjs look <folder> <day|dusk> <WxH> <stop[@seconds] ...>   the hall by itself
//   node scripts/dev/museum/page.mjs page <folder> <day|dusk> <WxH> <stop ...>             with its words
//   node scripts/dev/museum/page.mjs stills [study ...]        makes the photographs in public/gallery
//   node scripts/dev/museum/page.mjs frames [study ...]        makes the still in every frame (still.ts)
//   node scripts/dev/museum/page.mjs steps <day|dusk> <WxH> [folder]   one flick, one exhibit; how fast it draws; a film
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

const CARD = process.platform === "darwin";
const BASE = process.env.BASE ?? "http://localhost:3372";
const [what, ...args] = process.argv.slice(2);
const PHOTO = what === "stills" || what === "frames";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: CARD
    ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
    : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

const frame = (size) => {
  const [width, height] = size.split("x").map(Number);
  return { width, height };
};

async function visit(mode, size, recordVideo) {
  const [width, height] = size.split("x").map(Number);
  const phone = width < 700;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: phone ? 3 : 1,
    isMobile: phone,
    hasTouch: phone,
    colorScheme: mode === "dusk" ? "dark" : "light",
    ...(recordVideo && { recordVideo }),
  });
  await context.addCookies([{ name: "karman_replay_consent", value: "no", url: BASE }]);
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 300)));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("/gallery/")) console.log(r.status(), r.url());
  });
  await page.addInitScript(
    ([m, card]) => {
      localStorage.setItem("karman-site-theme", m);
      /* without a graphics card the hall is drawn all the same (lib/flight/sharpness.ts) */
      if (!card) sessionStorage.setItem("karman:valley-soft", "1");
    },
    [mode === "dusk" ? "dark" : "light", CARD]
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
  /* hidden, not gone: the page measures its words, and without them it would be read instead of walked */
  page.addStyleTag({
    content:
      ".hd,.gl-pin,.gl-pin *,.gl-ground,.gl-way,.gl-leave,.theme,.kc{visibility:hidden!important}",
  });

/** Draws one exact moment, once everything in it has loaded. */
async function hold(page, p, mode, seconds = p ? undefined : 0, photo, eye) {
  const draw = () =>
    page.evaluate(
      ([at, day, s, ph, e]) =>
        window.__walk(at, day, s ?? undefined, undefined, ph ?? undefined, e ?? undefined),
      [p, mode === "day" ? 1 : 0, seconds, photo, eye]
    );
  /* without a graphics card an exhibit takes its time, and until it stands the hall shows its photograph */
  if (PHOTO) await crisp(page, false);
  const end = Date.now() + 240_000;
  while (!(await draw())) {
    if (Date.now() > end) throw new Error(`stop ${p} did not load`);
    await page.waitForTimeout(150);
  }
  if (PHOTO) await crisp(page, true);
  await draw();
}

/** For a photograph: twice as many dots as it will have, however slow the computer. Not while an exhibit loads. */
const crisp = (page, on) =>
  page.evaluate((fine) => {
    const { museum } = window.__walk;
    window.__size ??= museum.size.bind(museum);
    museum.size = (w, h) =>
      fine ? window.__size(innerWidth * 2, innerHeight * 2) : window.__size(w, h);
    if (fine) museum.size();
  }, on);
/* the plain page's pictures: square, the whole exhibit and its painting, from where a visitor stands */
const WIDE = [1280, 960];
const EYE = [0.09, 1.72, 4.9, 0.09, 1.55, 0, 0.31];

if (what === "look" || what === "page") {
  const [out, mode, size, ...stops] = args;
  const page = await visit(mode, size);
  if (what === "look") await bare(page);
  for (const s of stops) {
    const [p, sec] = s.split("@");
    await hold(page, Number(p), mode, sec && Number(sec));
    await page.waitForTimeout(what === "page" ? 250 : 0);
    const path = `${out}/${what}-${mode}-${size.split("x")[0]}-${s}.jpg`;
    await page.screenshot({ path, quality: 92, type: "jpeg" });
  }
}

if (what === "stills" || what === "frames") {
  const { WORKS: keys } = await import("../../../src/lib/gallery/plan.ts");
  const shoot = async (page, name, quality, wide, clip) => {
    const png = `/tmp/museum-${name}.png`;
    await page.screenshot({ path: png, clip });
    execFileSync("cwebp", [
      "-quiet",
      ...(wide ? ["-resize", String(wide), "0"] : []),
      "-q",
      String(quality),
      png,
      "-o",
      `public/gallery/${name}.webp`,
    ]);
  };
  const wanted = (key) => !args.length || args.includes(key); // some studies only: stills review ai
  for (const mode of what === "frames" ? ["day", "dusk"] : []) {
    const page = await visit(mode, "1104x1000");
    await bare(page);
    for (const [i, key] of keys.entries()) {
      if (!wanted(key)) continue;
      await hold(page, i + 1, mode, 0, true);
      await shoot(page, `frame-${key}-${mode}`, 84, 1024);
      await shoot(page, `frame-${key}-${mode}-s`, 82, 640);
    }
    await page.context().close();
  }
  for (const mode of what === "stills" ? ["day", "dusk"] : []) {
    const [w, h] = WIDE;
    let page = await visit(mode, WIDE.join("x"));
    await bare(page);
    for (const [i, key] of keys.entries()) {
      if (!wanted(key)) continue;
      await hold(page, i + 1, mode, undefined, false, EYE);
      const clip = { x: (w - h) / 2, y: 0, width: h, height: h };
      await shoot(page, `still-${key}-${mode}`, 80, 0, clip);
    }
    await page.context().close();
    if (args.length) continue;
    page = await visit(mode, "1600x1000");
    await bare(page);
    await hold(page, 0, mode);
    await shoot(page, `open-${mode}`, 46);
    await page.context().close();
  }
}

if (what === "steps") {
  const [mode, size, out] = args;
  const page = await visit(mode, size, out && { dir: out, size: frame(size) });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    const log = (window.__log = []);
    let last = performance.now();
    const on = (t) => {
      log.push(+(t - last).toFixed(1));
      last = t;
      window.__raf = requestAnimationFrame(on);
    };
    requestAnimationFrame(on);
    window.__slow = [];
    new PerformanceObserver((l) => {
      for (const f of l.getEntries())
        window.__slow.push(
          `${f.duration.toFixed(0)} ms at ${(f.startTime / 1000).toFixed(1)} s: ` +
            f.scripts
              .map((s) => `${s.sourceFunctionName || s.invoker} ${s.duration.toFixed(0)}`)
              .join(", ")
        );
    }).observe({ type: "long-animation-frame" });
  });
  const here = () =>
    page.evaluate(
      () =>
        document.querySelector(".gl-pin:not([data-off]) :is(h1, h2)")?.textContent ?? "(between)"
    );
  await page.mouse.move(700, 400);
  const touch = size.split("x")[0] < 700 && (await page.context().newCDPSession(page));
  // a finger's swipe, or a trackpad's flick: up to its peak, then a second of momentum
  const flick = async (peak) => {
    if (touch) {
      const at = (type, y) =>
        touch.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x: 200, y }],
        });
      await at("touchStart", 420);
      for (let i = 1; i <= 8; i++) await at("touchMove", 420 - i * Math.sign(peak) * 30);
      return at("touchEnd");
    }
    for (let i = -3; i < 60; i++) {
      await page.mouse.wheel(0, peak * (i < 0 ? (4 + i) / 4 : Math.exp(-i / 14)));
      await page.waitForTimeout(16);
    }
  };
  console.log("lands on:", await here());
  await flick(-200);
  console.log("a flick back:", await here());
  /* to the last exhibit, not past it: one more step would leave the museum */
  const { WORKS: all } = await import("../../../src/lib/gallery/plan.ts");
  for (let k = 1; k <= all.length; k++) {
    await flick(k % 2 ? 60 : 400);
    await page.waitForTimeout(3200);
    console.log(`flick ${k}:`, await here());
  }
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(1600);
  console.log("arrow left:", await here());
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(1600);
  console.log("arrow down:", await here());
  const gaps = await page.evaluate(() => (cancelAnimationFrame(window.__raf), window.__log));
  const sorted = gaps.slice(5).sort((a, b) => a - b);
  const part = (q) => sorted[Math.floor(sorted.length * q)];
  console.log(
    `frames ${sorted.length}, ms between them: middle ${part(0.5)}, 95% ${part(0.95)}, 99% ${part(0.99)}, worst ${sorted.at(-1)}, over 33 ms: ${sorted.filter((g) => g > 33.5).length}`
  );
  console.log((await page.evaluate(() => window.__slow)).join("\n"));
  await page.context().close();
}
await browser.close();
