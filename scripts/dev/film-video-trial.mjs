// Film trial: the dark phone film scrubbed by scroll as (a) the frames the site uses today and (b) one
// ordinary video file (H.264, a key frame every 6 frames, no audio), in WebKit (Safari's engine) on the
// same LTE-like line (4 Mbit/s, 100 ms). Not the site: one plain page per way, of the home page's scroll
// length on a phone (8078 px), scrolled down at 500 px/s from 2 s after load, held 1 s, and scrolled back up.
// The frames page follows the site's player (lib/footage/frames.ts): six downloads at a time, the frames
// ahead of the camera first, 20 decoded ahead and 8 behind, a missing frame holds the one on screen. The
// video page sets currentTime each animation frame and reads the frame actually shown with
// requestVideoFrameCallback.
//
//   node scripts/dev/film-video-trial.mjs <frames folder> <video.mp4> <out.json> [video.webm]
//
// Run by the film-evidence workflow (trial input). Linux WebKit may lack H.264, which Safari has: the page
// offers both and the result says which one played.
import { readFileSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { webkit } from "@playwright/test";

const [framesDir, videoFile, outFile, webmFile] = process.argv.slice(2);
const ORIGIN = "http://trial.local";
const RATE = 4_000_000 / 8; // bytes per second
const LATENCY = 100;
const ROOM = 8078; // the home page's scroll length on a 440 x 956 phone (film evidence, 2026-12-09)
const SPEED = 500;
const FPS = 24;
const names = readdirSync(framesDir)
  .filter((n) => n.endsWith(".webp"))
  .sort();
const COUNT = names.length;

const shared = `
const COUNT = ${COUNT}, FPS = ${FPS};
const log = { start: performance.now(), shown: [], wanted: [], ready: [] };
window.__log = log;
const want = () => Math.round(Math.min(1, Math.max(0, scrollY / (document.documentElement.scrollHeight - innerHeight))) * (COUNT - 1));
const stage = document.createElement("div");
stage.style.cssText = "position:fixed;inset:0;background:#000";
document.body.append(stage);
document.body.style.cssText = "margin:0;height:${ROOM + 956}px";
`;

const framesPage = `<!doctype html><meta name=viewport content="width=device-width"><body><script>
${shared}
const canvas = document.createElement("canvas"); canvas.width = 540; canvas.height = 960;
canvas.style.cssText = "width:100%;height:100%;object-fit:cover"; stage.append(canvas);
const ctx = canvas.getContext("2d");
const files = [], frames = [], asked = new Uint8Array(COUNT);
let heading = 1, shown = -1, last = 0, inflight = 0;
const AHEAD = 40, BEHIND = 8, AK = 20, BK = 8, KEY = 48;
const order = []; for (let s = 64; s >= 1; s = s / 2) for (let i = 0; i < COUNT; i += s) if (!order.includes(i)) order.push(i);
const next = () => { const at = want();
  for (let d = 0; d <= AHEAD; d++) { const i = at + heading * d; if (i >= 0 && i < COUNT && !asked[i]) return i;
    const j = at - heading * d; if (d > 0 && d <= BEHIND && j >= 0 && j < COUNT && !asked[j]) return j; }
  for (const i of order) if (!asked[i]) return i; return -1; };
const keep = (i, at) => { const d = (i - at) * heading; return (d >= -BK && d <= AK) || i % KEY === 0 || i === COUNT - 1; };
const decode = (i) => { if (!files[i] || frames[i] || frames[i] === null) return; frames[i] = null;
  createImageBitmap(files[i]).then((b) => { if (!keep(i, want())) { b.close(); frames[i] = undefined; return; } frames[i] = b; }); };
const pump = () => { while (inflight < 6) { const i = next(); if (i < 0) return; asked[i] = 1; inflight++;
  fetch("/f/" + i).then((r) => r.blob()).then((b) => { files[i] = b; log.ready.push([performance.now() - log.start, i]); inflight--; if (keep(i, want())) decode(i); pump(); }); } };
pump();
const standIn = (w) => { if (frames[w]) return w; if (shown < 0 || !frames[shown]) { for (let d = 0; d < COUNT; d++) { if (frames[w - d]) return w - d; if (frames[w + d]) return w + d; } return -1; }
  const back = w > shown ? -1 : 1; for (let j = w + back; j !== shown; j += back) if (frames[j]) return j; return shown; };
const tick = () => { const w = want(); if (w !== last) heading = w > last ? 1 : -1; last = w;
  for (let d = -BK; d <= AK; d++) decode(w + heading * d);
  for (let i = 0; i < COUNT; i++) if (frames[i] && !keep(i, w)) { frames[i].close(); frames[i] = undefined; }
  const i = standIn(w); const t = performance.now() - log.start;
  if (i >= 0 && i !== shown) { ctx.drawImage(frames[i], 0, 0); shown = i; }
  log.wanted.push([t, w]); log.shown.push([t, shown]); requestAnimationFrame(tick); };
requestAnimationFrame(tick);
</script>`;

const videoPage = `<!doctype html><meta name=viewport content="width=device-width"><body><script>
${shared}
const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto";
v.style.cssText = "width:100%;height:100%;object-fit:cover"; stage.append(v);
// H.264 first, as Safari would take it; VP9 for an engine without H.264
for (const [src, type] of [["/film.mp4", "video/mp4"], ["/film.webm", "video/webm"]]) {
  const el = document.createElement("source"); el.src = src; el.type = type; v.append(el); }
v.load();
let shown = -1, aim = -1;
const seen = (now, meta) => { shown = Math.round(meta.mediaTime * FPS); v.requestVideoFrameCallback(seen); };
if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(seen);
const note = () => { const b = v.buffered; const t = performance.now() - log.start;
  log.ready.push([t, b.length ? Math.round(b.end(b.length - 1) * FPS) : 0]); };
v.addEventListener("progress", note); v.addEventListener("loadeddata", note);
const tick = () => { const w = want(); const t = performance.now() - log.start;
  if (w !== aim && v.readyState >= 1) { v.currentTime = (w + 0.5) / FPS; aim = w; }
  log.wanted.push([t, w]); log.shown.push([t, shown]); requestAnimationFrame(tick); };
requestAnimationFrame(tick);
</script>`;

function summarise(log, bytes, screens) {
  // the frame wanted and the frame on screen, sampled every animation frame while the page scrolls
  const rows = log.wanted.map(([t, w], k) => ({ t, w, s: log.shown[k][1] }));
  const moving = rows.filter((r, k) => k > 0 && r.w !== rows[k - 1].w);
  const part = (from, to) => {
    const rs = moving.filter((r) => r.t >= from && r.t < to);
    const stale = rs.filter((r) => r.s < 0 || Math.abs(r.s - r.w) > 1).length;
    let jump = 0;
    let off = 0;
    for (let k = 1; k < rs.length; k++) jump = Math.max(jump, Math.abs(rs[k].s - rs[k - 1].s));
    for (const r of rs) off = Math.max(off, r.s < 0 ? Infinity : Math.abs(r.s - r.w));
    return {
      samples: rs.length,
      staleShare: rs.length ? +(stale / rs.length).toFixed(3) : null,
      biggestJump: jump,
      furthestBehind: off,
    };
  };
  const t0 = 2000;
  const down = ROOM / SPEED;
  // the first three screens of scroll: until the frame under three screens down is in (frames: downloaded;
  // video: buffered up to it)
  const firstScreens = Math.round(((956 * 3) / ROOM) * (COUNT - 1));
  const readyAt = (() => {
    const got = new Set();
    for (const [t, i] of log.ready) {
      got.add(i);
      if (
        screens === "video"
          ? i >= firstScreens
          : [...Array(firstScreens + 1).keys()].every((j) => got.has(j))
      )
        return +(t / 1000).toFixed(2);
    }
    return null;
  })();
  return {
    bytes,
    firstThreeScreensInBySec: readyAt,
    down: part(t0, t0 + down * 1000),
    firstThreeScreens: part(t0, t0 + ((956 * 3) / SPEED) * 1000),
    up: part(t0 + down * 1000 + 1000, t0 + 2 * down * 1000 + 1000),
  };
}

const browser = await webkit.launch();
const out = {};
for (const way of ["frames", "video"]) {
  const context = await browser.newContext({ viewport: { width: 440, height: 956 } });
  let pipeFree = 0;
  await context.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    let body;
    let type = "text/html";
    if (path === "/") body = Buffer.from(way === "frames" ? framesPage : videoPage);
    else if (path.startsWith("/f/")) {
      body = readFileSync(join(framesDir, names[Number(path.slice(3))]));
      type = "image/webp";
    } else if ((path === "/film.mp4" && videoFile) || (path === "/film.webm" && webmFile)) {
      const all = readFileSync(path === "/film.mp4" ? videoFile : webmFile);
      type = path === "/film.mp4" ? "video/mp4" : "video/webm";
      // the video element asks for byte ranges
      const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers()["range"] ?? "");
      const from = range ? Number(range[1]) : 0;
      const to = range && range[2] ? Number(range[2]) : all.length - 1;
      body = all.subarray(from, to + 1);
      const now = Date.now();
      const start = Math.max(now + LATENCY, pipeFree);
      pipeFree = start + (body.length / RATE) * 1000;
      await new Promise((done) => setTimeout(done, pipeFree - now));
      return route
        .fulfill({
          status: range ? 206 : 200,
          body,
          headers: {
            "content-type": type,
            "accept-ranges": "bytes",
            "content-length": String(body.length),
            ...(range ? { "content-range": `bytes ${from}-${to}/${all.length}` } : {}),
          },
        })
        .catch(() => {});
    } else return route.fulfill({ status: 404, body: "" });
    const now = Date.now();
    const start = Math.max(now + LATENCY, pipeFree);
    pipeFree = start + (body.length / RATE) * 1000;
    await new Promise((done) => setTimeout(done, pipeFree - now));
    await route.fulfill({ status: 200, body, headers: { "content-type": type } }).catch(() => {});
  });
  const page = await context.newPage();
  await page.goto(`${ORIGIN}/`);
  await page.waitForTimeout(2000);
  for (const dir of [1, -1]) {
    const t0 = Date.now();
    for (;;) {
      const y = ((Date.now() - t0) / 1000) * SPEED;
      const to = dir === 1 ? Math.min(ROOM, y) : Math.max(0, ROOM - y);
      await page.evaluate((v) => window.scrollTo(0, v), to);
      if ((dir === 1 && to >= ROOM) || (dir === -1 && to <= 0)) break;
      await page.waitForTimeout(30);
    }
    await page.waitForTimeout(1000);
  }
  const log = await page.evaluate(() => window.__log);
  const played = await page.evaluate(() => document.querySelector("video")?.currentSrc ?? null);
  const bytes =
    way === "frames"
      ? names.reduce((s, n) => s + statSync(join(framesDir, n)).size, 0)
      : statSync(played?.endsWith(".webm") ? webmFile : videoFile).size;
  out[way] = summarise(log, bytes, way);
  if (way === "video") {
    out[way].played = played;
    out[way].anyFrameShown = log.shown.some(([, s]) => s >= 0);
  }
  await context.close();
}
await browser.close();
writeFileSync(outFile, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
