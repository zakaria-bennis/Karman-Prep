// Pictures and clips for the background options round (/dev/backdrops, 2026-12-05).
// Takes full-size screenshots of a list of pages at the given sizes, in dark mode unless told otherwise,
// and optionally records a short clip of each (Chrome's own screencast frames, timed and turned into a
// 30 fps MP4 with ffmpeg: what was really painted, held until the next painted frame).
//
//   node scripts/dev/backdrops-shots.mjs --base http://localhost:3463 --out <folder> --jobs <jobs.json>
//
// jobs.json is a list of { name, url, sizes: ["desk","phone"], mode: "dark"|"light", wait: ms,
//   click: "text" or ["texts"] to click first, in order (optional), video: seconds (optional) }.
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
const only = arg("only");
const SIZES = { desk: [1440, 900], phone: [390, 844] };
mkdirSync(out, { recursive: true });

const gpu = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"];
const browser = await chromium.launch(
  process.env.PW_BUNDLED ? { args: gpu } : { channel: "chrome", args: gpu }
);

for (const job of jobs) {
  if (only && !job.name.includes(only)) continue;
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
    await page.route("**/*", (route) => {
      const req = route.request();
      if (req.method() === "GET" || req.method() === "HEAD") return route.continue();
      console.log("  blocked", req.method(), new URL(req.url()).pathname);
      return route.abort();
    });
    await page.addInitScript((m) => {
      try {
        localStorage.setItem("karman-site-theme", m);
        sessionStorage.setItem("karman:claim-seen", "1");
      } catch {}
      const s = document.createElement("style");
      s.textContent =
        'nextjs-portal,[role="dialog"][aria-labelledby="replay-consent-title"],[aria-label*="cookie" i]{display:none!important}';
      document.addEventListener("DOMContentLoaded", () => document.head.append(s));
    }, mode);
    /* the shared dev server is sometimes restarted under us: try again for up to three minutes */
    for (let tries = 0; ; tries++) {
      try {
        await page.goto(base + job.url, { waitUntil: "load", timeout: 300000 });
        break;
      } catch (e) {
        if (tries > 18) throw e;
        await page.waitForTimeout(10000);
      }
    }
    for (const text of [job.click ?? []].flat()) {
      await page.waitForTimeout(2500);
      const hit = page.getByText(text, { exact: true }).first();
      if (await hit.count()) await hit.click({ timeout: 20000 }).catch(() => {});
    }
    await page.waitForTimeout(job.wait ?? 7000);
    await page.screenshot({ path: path.join(out, `${tag}.png`) });
    if (job.video) await clip(page, path.join(out, `${tag}.mp4`), job.video, width, height);
    await ctx.close();
    console.log("shot", tag);
  }
}
await browser.close();

/** Records `seconds` of what Chrome paints, as a 30 fps MP4. */
async function clip(page, file, seconds, width, height) {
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
    quality: 90,
    maxWidth: width,
    maxHeight: height,
    everyNthFrame: 1,
  });
  await page.waitForTimeout(seconds * 1000 + 300);
  await cdp.send("Page.stopScreencast");
  if (!frames.length) return;
  const t0 = frames[0].t;
  let n = 0;
  for (let k = 0, i = 0; k < seconds * 30; k++) {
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
  console.log(`  clip ${path.basename(file)}: ${frames.length} painted frames in ${seconds} s`);
}
