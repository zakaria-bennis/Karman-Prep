// Records one sketch as a clip, frame by frame on the sketch's own clock (?rec), so the clip shows exactly
// what the sketch draws and nothing stutters because of the capture.
//   node tools/record.mjs <sketch> <desk|phone> [seconds] [--sheet]
// Needs the sketches served on :4811 (the "home-directions-sketches" entry in .claude/launch.json).
import { createRequire } from "module";
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
const require = createRequire(path.resolve("../../package.json"));
const { chromium } = require("playwright");

const [name, kind = "desk", secs = "14"] = process.argv.slice(2);
const fps = 30, N = Math.round(+secs * fps);
const size = kind === "phone" ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 1 };
const tmp = fs.mkdtempSync(`/tmp/claude-501/rec-${name}-${kind}-`);
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu-rasterization", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, isMobile: !!size.isMobile, hasTouch: !!size.hasTouch, reducedMotion: process.env.REDUCED ? "reduce" : "no-preference" });
const page = await ctx.newPage();
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
page.on("pageerror", (e) => console.log("pageerror:", e.message));
await page.goto(`http://localhost:4811/${name}/?rec${process.env.Q ? "&" + process.env.Q : ""}`, { waitUntil: "load" });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
await page.evaluate(() => window.__frame(0));
await page.waitForTimeout(1500);
for (let i = 0; i < N; i++) {
  await page.evaluate((t) => window.__frame(t), i / fps);
  await page.screenshot({ path: `${tmp}/f${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 92 });
}
await browser.close();
const out = path.resolve(`clips/${name}-${kind}${process.env.REDUCED ? "-still" : ""}.mp4`);
const scale = kind === "phone" ? "scale=780:1688" : "scale=1440:900";
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", `${tmp}/f%04d.jpg`, "-vf", `${scale}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-movflags", "+faststart", out]);
// a sheet of every half second, for looking at the motion without playing it
const sheet = `/private/tmp/claude-501/s/483928718704/scratchpad/sheet-${name}-${kind}.jpg`;
const cols = kind === "phone" ? 10 : 6;
const rows = Math.ceil(N / 15 / cols);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", out, "-vf", `fps=2,scale=${kind === "phone" ? 180 : 360}:-1,tile=${cols}x${rows}`, "-frames:v", "1", sheet]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(out, (fs.statSync(out).size / 1e6).toFixed(1) + " MB", sheet);
