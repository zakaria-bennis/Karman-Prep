// Pictures and clips of the scroll-driven descent (/dev/descent, 2026-12-05).
// For each page and size: waits until every layer is painted, then
//   - photographs the five moments (space, upper air, clouds, the turn, the valley) by scrolling there
//     and letting the camera settle, and
//   - records a real scroll from the top of the page to the bottom (mouse wheel on a desktop, a touch drag
//     on a phone), as a 30 fps MP4 of what Chrome really painted.
//
//   node scripts/dev/descent-shots.mjs --base http://localhost:3463 --out <folder> --jobs <jobs.json>
//
// jobs.json: [{ name, url, sizes: ["desk","phone"], mode: "dark"|"light", moments: true, video: seconds,
//   rest: true (a still screen: one picture, no scrolling), at: [0.5, 0.55] (other scroll points),
//   hold: seconds (a clip with no scrolling, for what moves by itself) }]
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const base = arg("base", "http://localhost:3463");
const out = arg("out", "shots");
const jobs = JSON.parse(readFileSync(arg("jobs"), "utf8"));
const SIZES = { desk: [1440, 900], phone: [390, 844] };
const MOMENTS = { space: 0, air: 0.27, clouds: 0.43, turn: 0.62, valley: 0.97 };
mkdirSync(out, { recursive: true });

const gpu = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"];
const browser = await chromium.launch({ channel: "chrome", args: gpu });

for (const job of jobs) {
  for (const size of job.sizes ?? ["desk", "phone"]) {
    const [width, height] = SIZES[size];
    const mode = job.mode ?? "dark";
    const tag = `${job.name}-${mode}-${size === "desk" ? "1440" : "390"}`;
    const ctx = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      colorScheme: mode,
      isMobile: size === "phone",
      hasTouch: size === "phone",
    });
    const page = await ctx.newPage();
    /* local dev talks to the live database: send nothing that could write to it (analytics included) */
    await page.route("**/*", (route) =>
      ["GET", "HEAD"].includes(route.request().method()) ? route.continue() : route.abort()
    );
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem("karman:claim-seen", "1");
      } catch {}
      const s = document.createElement("style");
      s.textContent =
        'nextjs-portal,[role="dialog"][aria-labelledby="replay-consent-title"],[aria-label*="cookie" i]{display:none!important}';
      document.addEventListener("DOMContentLoaded", () => document.head.append(s));
    });
    for (let tries = 0; ; tries++) {
      try {
        await page.goto(base + job.url, { waitUntil: "load", timeout: 300000 });
        break;
      } catch (e) {
        if (tries > 18) throw e;
        await page.waitForTimeout(10000);
      }
    }
    // the dev server sometimes stalls a first load; one reload, then give up
    await page
      .waitForSelector(".ds-stage[data-painted]", { state: "attached", timeout: 90000 })
      .catch(async () => {
        await page.reload({ waitUntil: "load", timeout: 300000 });
        await page.waitForSelector(".ds-stage[data-painted]", {
          state: "attached",
          timeout: 120000,
        });
      });
    const paintMs = await page.$eval(".ds-stage", (e) => e.getAttribute("data-painted"));
    await page.waitForTimeout(1500);
    if (job.rest) {
      await page.screenshot({ path: path.join(out, `${tag}.png`) });
      console.log("shot", tag, `painted in ${paintMs} ms`);
      await ctx.close();
      continue;
    }
    if (job.moments !== false) {
      const at = job.at ? Object.fromEntries(job.at.map((f) => [`p${f}`, f])) : MOMENTS;
      for (const [name, p] of Object.entries(at)) {
        await page.evaluate((f) => {
          const max = document.documentElement.scrollHeight - innerHeight;
          scrollTo({ top: Math.round(max * f), behavior: "instant" });
        }, p);
        await page.waitForTimeout(1400);
        await page.screenshot({ path: path.join(out, `${tag}-${name}.png`) });
      }
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(1200);
    }
    if (job.video)
      await scrollClip(page, path.join(out, `${tag}-scroll.mp4`), job.video, width, height, size);
    if (job.hold)
      await scrollClip(page, path.join(out, `${tag}-hold.mp4`), job.hold, width, height, "hold");
    console.log("shot", tag, `painted in ${paintMs} ms`);
    await ctx.close();
  }
}
await browser.close();

/** Scrolls the page from top to bottom over `seconds` the way a person does, and records it. */
async function scrollClip(page, file, seconds, width, height, size) {
  const dir = file + ".frames";
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push({ t: f.metadata.timestamp, data: f.data });
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 88,
    maxWidth: width,
    maxHeight: height,
  });
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const lead = 1.2;
  const run = seconds - 2 * lead;
  await page.waitForTimeout(lead * 1000);
  if (size === "hold") {
    // no scrolling: only what moves by itself
    await page.waitForTimeout(run * 1000);
  } else if (size === "phone") {
    // a touch drag: many short swipes, as a thumb does, at a steady pace
    const swipes = Math.ceil(total / (height * 0.5));
    const each = total / swipes;
    for (let i = 0; i < swipes; i++) {
      await cdp.send("Input.synthesizeScrollGesture", {
        x: Math.round(width / 2),
        y: Math.round(height * 0.75),
        yDistance: -Math.round(each),
        speed: Math.round(each / ((run * 1000) / swipes / 1000)),
        gestureSourceType: "touch",
        preventFling: true,
      });
    }
  } else {
    await page.mouse.move(width / 2, height / 2);
    const steps = Math.round(run * 12);
    const t0 = Date.now();
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, total / steps);
      const wait = t0 + ((i + 1) * run * 1000) / steps - Date.now();
      if (wait > 0) await page.waitForTimeout(wait);
    }
  }
  await page.waitForTimeout(lead * 1000 + 300);
  await cdp.send("Page.stopScreencast");
  if (!frames.length) return;
  const t0 = frames[0].t;
  const end = frames[frames.length - 1].t;
  let n = 0;
  for (let k = 0, i = 0; t0 + k / 30 <= end; k++) {
    const at = t0 + k / 30;
    while (i + 1 < frames.length && frames[i + 1].t <= at) i++;
    writeFileSync(
      path.join(dir, `${String(n++).padStart(5, "0")}.jpg`),
      Buffer.from(frames[i].data, "base64")
    );
  }
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-framerate",
    "30",
    "-i",
    path.join(dir, "%05d.jpg"),
    "-vf",
    `scale=${width}:${height}:flags=lanczos,format=yuv420p`,
    "-c:v",
    "libx264",
    "-crf",
    "20",
    "-movflags",
    "+faststart",
    file,
  ]);
  rmSync(dir, { recursive: true, force: true });
  console.log(
    `  clip ${path.basename(file)}: ${frames.length} painted frames, ${(n / 30).toFixed(1)} s`
  );
}
