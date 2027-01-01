// The museum under a finger, on a phone's screen, on the running dev server (BASE, http://localhost:3372):
//
//   node scripts/dev/museum/swipe.mjs <out.mp4> [day|dusk] [WxH]
//
// A real touch goes through the browser, but the page's own clock only moves on once a picture is taken: the film runs at its
// true speed however slow the computer. It says nothing about how fast a phone draws it. A light dot shows the finger.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE ?? "http://localhost:3372";
const FPS = 30;
const [out, mode = "dusk", size = "390x844"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const CARD = process.platform === "darwin";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: CARD
    ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
    : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  colorScheme: mode === "dusk" ? "dark" : "light",
});
await context.addCookies([{ name: "karman_replay_consent", value: "no", url: BASE }]);
const page = await context.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 300)));
await page.addInitScript(
  (theme) => {
    localStorage.setItem("karman-site-theme", theme);
    sessionStorage.setItem("karman:valley-soft", "1");
    const now = performance.now.bind(performance);
    const raf = window.requestAnimationFrame.bind(window);
    let held = null;
    let waiting = [];
    performance.now = () => held ?? now();
    window.requestAnimationFrame = (f) => (held === null ? raf(f) : waiting.push(f));
    window.__clock = {
      stop: () => (held = now()),
      step: (ms) => {
        held += ms;
        const go = waiting;
        waiting = [];
        go.forEach((f) => f(held));
      },
    };
  },
  mode === "dusk" ? "dark" : "light"
);
await page.goto(`${BASE}/research`, { waitUntil: "domcontentloaded" });
await page.addStyleTag({
  content: `nextjs-portal{display:none!important}
    #finger{position:fixed;z-index:99;left:-25px;top:-25px;width:50px;height:50px;border-radius:50%;pointer-events:none;
      background:rgb(255 255 255/.34);box-shadow:0 0 0 1.5px rgb(255 255 255/.75),0 2px 12px rgb(0 0 0/.4);opacity:0}`,
});
await page.waitForFunction(() => document.getElementById("ks")?.dataset.gallery === "ready", null, {
  timeout: 60_000,
});
await page.evaluate(() => {
  document.body.append(Object.assign(document.createElement("div"), { id: "finger" }));
  /* a sharper picture than a computer with no graphics card is given */
  const { museum } = window.__walk;
  const sized = museum.size.bind(museum);
  const canvas = document.querySelector(".gl-stage canvas");
  const [w, h] = [canvas.clientWidth, canvas.clientHeight].map((v) => Math.round(v * 1.6));
  museum.size = () => (canvas.width === w && canvas.height === h ? undefined : sized(w, h));
});
await page.waitForTimeout(900);

const touch = await context.newCDPSession(page);
const folder = mkdtempSync(join(tmpdir(), "swipe-"));
let shots = 0;
let finger = null;
let passing = 0;
const place = () => page.evaluate(() => document.querySelector(".gl-hide")?.textContent);
/** The next exhibits come in while the clock stands. */
const loaded = async (...keys) => {
  const end = Date.now() + 90_000;
  const there = () =>
    page.evaluate(
      (all) => (window.__clock.step(0), all.every((k) => window.__walk.museum.has(k))),
      keys
    );
  while (!(await there()) && Date.now() < end) await page.waitForTimeout(8);
  if (Date.now() >= end) console.log("still not there:", keys.join());
};
const send = (type) =>
  touch.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: type === "touchEnd" ? [] : [{ x: finger[0], y: finger[1] }],
  });
async function shot() {
  await page.evaluate(
    ([at, ms, shows]) => {
      window.__clock.step(ms);
      const dot = document.getElementById("finger");
      dot.style.opacity = shows;
      if (at) dot.style.translate = `${at[0]}px ${at[1]}px`;
    },
    [finger, 1000 / FPS, passing]
  );
  await page.screenshot({
    path: join(folder, `${String(shots++).padStart(4, "0")}.jpg`),
    type: "jpeg",
    quality: 92,
  });
}
const rest = async (seconds) => {
  for (let i = 0; i < Math.round(seconds * FPS); i++) {
    passing = Math.max(0, passing - 0.3);
    await shot();
  }
};
/** The finger comes down, goes through these places (x, y, seconds) and lifts. */
async function drag(from, ways) {
  finger = from;
  passing = 1;
  await send("touchStart");
  await shot();
  for (const [x, y, seconds, ease = (t) => t] of ways) {
    const [a, b] = finger;
    const n = Math.max(1, Math.round(seconds * FPS));
    for (let i = 1; i <= n; i++) {
      finger = [a + (x - a) * ease(i / n), b + (y - b) * ease(i / n)];
      await send("touchMove");
      await shot();
    }
  }
  await send("touchEnd");
}
const soft = (t) => t * t * (3 - 2 * t);
const say = async (what) =>
  console.log(`${(shots / FPS).toFixed(1)} s  ${what}:`, (await place()) || "the opening");

await page.evaluate(() => window.__clock.stop());
await loaded("retrieval", "mixed");
await rest(0.8);
await drag([300, 500], [[190, 496, 0.13]]);
await rest(3.1);
await say("a short swipe on");
await loaded("mixed", "steps");
await drag(
  [290, 300],
  [
    [245, 302, 0.35, soft],
    [240, 302, 0.25],
  ]
);
await rest(0.8);
await say("a half-hearted one");
await drag(
  [320, 560],
  [
    [120, 556, 0.7, soft],
    [60, 556, 0.25, soft],
  ]
);
await rest(3.2);
await say("slowly along the wall");
await loaded("steps", "spacing");
await drag([310, 420], [[180, 418, 0.13]]);
await rest(0.17);
await drag(
  [120, 420],
  [
    [250, 420, 0.4, soft],
    [270, 420, 0.1],
  ]
);
await rest(1.2);
await say("caught on the way and turned round");
await drag([310, 420], [[180, 418, 0.13]]);
await rest(2.2);
await say("on");
await drag([200, 260], []);
await rest(1.6);
await loaded("spacing");
await drag([310, 420], [[180, 418, 0.13]]);
await rest(2.6);
await say("on");
await browser.close();
execFileSync("ffmpeg", [
  "-v",
  "error",
  "-y",
  "-framerate",
  String(FPS),
  "-i",
  join(folder, "%04d.jpg"),
  "-vf",
  "format=yuv420p",
  "-c:v",
  "libx264",
  "-preset",
  "slow",
  "-crf",
  process.env.CRF ?? "25",
  "-movflags",
  "+faststart",
  out,
]);
if (process.env.KEEP) console.log(folder);
else rmSync(folder, { recursive: true });
console.log(`${(shots / FPS).toFixed(1)} s, ${shots} pictures`);
