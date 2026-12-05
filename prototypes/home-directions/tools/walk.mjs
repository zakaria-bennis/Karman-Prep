// Records a full walk down the preview home page (/preview/home) as a clip, frame by frame on a fake clock,
// so the clip shows exactly what the page draws and nothing stutters because of the capture.
//   node tools/walk.mjs <desk|phone> <light|dark> [--still]
// Needs the dev server on :3311 (the "home-directions-dev" entry in .claude/launch.json). The page's timers
// and animation frames run on Playwright's clock; its CSS animations are slowed to match the capture; the
// scroll follows a path with a pause at each section. Requests that would write to the live database
// (tracking, consent) are blocked, and the cookie note is hidden.
import { createRequire } from "module";
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
const require = createRequire(path.resolve("../../package.json"));
const { chromium } = require("playwright");

const [kind = "desk", mode = "light", flag] = process.argv.slice(2);
const still = flag === "--still";
const fps = 30;
const size =
  kind === "phone"
    ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { width: 1440, height: 900, deviceScaleFactor: 1 };
const name = `preview-${kind}-${mode}${still ? "-still" : ""}`;
const tmp = fs.mkdtempSync(`/tmp/claude-501/walk-${name}-`);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal", "--enable-gpu-rasterization", "--ignore-gpu-blocklist"],
});
const ctx = await browser.newContext({
  viewport: { width: size.width, height: size.height },
  deviceScaleFactor: size.deviceScaleFactor,
  isMobile: !!size.isMobile,
  hasTouch: !!size.hasTouch,
  reducedMotion: still ? "reduce" : "no-preference",
  colorScheme: mode,
});
await ctx.route(/\/api\/(track|consent)/, (r) => r.fulfill({ status: 204, body: "" }));
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message));
await page.clock.install({ time: new Date("2026-12-04T09:00:00") });
await page.addInitScript((m) => {
  try {
    localStorage.setItem("karman-site-theme", m);
  } catch {}
}, mode);
await page.goto("http://localhost:3311/preview/home", { waitUntil: "load", timeout: 180000 });
await page.addStyleTag({
  content: ".kc, nextjs-portal { display: none !important; } html { scroll-behavior: auto !important; }",
});
/* the site's own theme switch, if the page did not start in the mode we want */
await page.clock.runFor(1500);
const now = await page.evaluate(() => document.getElementById("ks")?.dataset.mode);
if (now !== mode) {
  await page.click(".theme");
  await page.clock.runFor(1500);
}
/* let the landscape load its pictures (real time), then settle on the clock */
await page.waitForTimeout(6000);
await page.clock.runFor(3000);
const cdp = await ctx.newCDPSession(page);
await cdp.send("Animation.enable");

/* the scroll path: a pause at the top, the dive slowly, then a stop at each section */
const stops = await page.evaluate(() => {
  const vh = innerHeight;
  const max = document.documentElement.scrollHeight - vh;
  const at = (sel, k = 0.5) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const top = el.getBoundingClientRect().top + scrollY;
    return Math.min(max, Math.max(0, top + el.offsetHeight * k - vh / 2));
  };
  const open = document.querySelector(".pv-open");
  const openEnd = open.offsetHeight - vh;
  const list = [
    [0, 2.6],
    [openEnd * 0.98, 0.4, 5.5],
    [at(".pv-air"), 2.2],
    [at("#proof", 0.35), 2.8],
    [at("#who", 0.5), 3],
    [at("#how", 0.3), 2],
    [at("#how", 0.75), 2],
    [at("#receipts", 0.45), 2.6],
    [document.querySelector("#offer").getBoundingClientRect().top + scrollY + 40, 1.6],
    [at("#offer", 0.75), 2.6],
    [at("#ask", 0.5), 3.4],
    [max, 1.6],
  ].filter((s) => s[0] !== null);
  return list;
});
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const ys = [];
const keep = new Map(); /* frame -> still number: the last frame of each pause is also kept as a still */
let y = 0;
const walkStops = process.env.SHORT ? stops.slice(0, 3) : stops;
for (const [to, hold, travel] of walkStops) {
  const dist = Math.abs(to - y);
  const secs = travel ?? Math.min(3.2, Math.max(1.1, dist / (kind === "phone" ? 650 : 900)));
  const n = to === y ? 0 : Math.round(secs * fps);
  for (let i = 1; i <= n; i++) ys.push(y + (to - y) * ease(i / n));
  y = to;
  for (let i = 0; i < Math.round(hold * fps); i++) ys.push(y);
  keep.set(ys.length - 1, keep.size + 1);
}
const stillDir = path.resolve("stills");
fs.mkdirSync(stillDir, { recursive: true });

let rate = 0.2;
await cdp.send("Animation.setPlaybackRate", { playbackRate: rate });
let t0 = Date.now();
for (let i = 0; i < ys.length; i++) {
  await page.evaluate((yy) => {
    scrollTo(0, yy);
    dispatchEvent(new Event("scroll"));
  }, ys[i]);
  await page.clock.runFor(1000 / fps);
  await page.screenshot({ path: `${tmp}/f${String(i).padStart(5, "0")}.jpg`, type: "jpeg", quality: 90 });
  if (keep.has(i)) {
    fs.copyFileSync(
      `${tmp}/f${String(i).padStart(5, "0")}.jpg`,
      `${stillDir}/${name}-${String(keep.get(i)).padStart(2, "0")}.jpg`
    );
  }
  /* keep the CSS animations at the clip's pace: one clip frame per real capture time */
  if (i % 30 === 29) {
    const per = (Date.now() - t0) / 30 / 1000;
    const next = Math.max(0.02, Math.min(1, 1 / fps / per));
    if (Math.abs(next - rate) / rate > 0.15) {
      rate = next;
      await cdp.send("Animation.setPlaybackRate", { playbackRate: rate });
    }
    t0 = Date.now();
  }
}
await browser.close();
const out = path.resolve(`clips/${name}.mp4`);
const scale = kind === "phone" ? "scale=780:1688" : "scale=1440:900";
execFileSync("ffmpeg", [
  "-y", "-loglevel", "error", "-framerate", String(fps), "-i", `${tmp}/f%05d.jpg`,
  "-vf", `${scale}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "22",
  "-movflags", "+faststart", out,
]);
/* a sheet of one frame a second, for looking at the walk without playing it */
const sheet = `/private/tmp/claude-501/s/483928718704/scratchpad/sheet-${name}.jpg`;
const cols = kind === "phone" ? 12 : 8;
const rows = Math.ceil(ys.length / fps / cols);
execFileSync("ffmpeg", [
  "-y", "-loglevel", "error", "-i", out,
  "-vf", `fps=1,scale=${kind === "phone" ? 160 : 300}:-1,tile=${cols}x${rows}`, "-frames:v", "1", sheet,
]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(out, (fs.statSync(out).size / 1e6).toFixed(1) + " MB", (ys.length / fps).toFixed(1) + " s", sheet);
