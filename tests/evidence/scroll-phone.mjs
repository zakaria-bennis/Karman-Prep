// How smoothly the marketing pages scroll in iPhone Safari, before and after a change. Run by scroll-phone.yml on a
// Mac runner: the real Safari of a simulated iPhone, driven by safaridriver, with a scripted finger.
//   cost     one picture of the valley, drawn alone at a fixed size: what it asks of the graphics chip (draws,
//            triangles, pixels), and how long it takes three ways: until the page's own code is done, until
//            gl.finish() returns, and until a pixel can be read back, which is when the chip has really finished.
//   scroll   the same finger down and up the page: the time between two pictures of the page, and what the valley
//            drew meanwhile. Repeated with one suspect at a time turned off, to see what each is worth.
// The simulator draws on the runner's graphics chip, never an iPhone's: compare the numbers with each other, and
// never read them as a phone's.
// In place of a simulated iPhone's id, "webkit" or "chromium" uses Playwright's browser at the same size: WebKit is
// the engine under Safari and draws from a process of its own, as Safari does.
// Usage: node tests/evidence/scroll-phone.mjs <udid|webkit|chromium> <out folder> <name>=<base url> [...]
//   PAGES=/,/schools  MODES=light,dark  SUSPECTS=1  FILMS=1
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const [udid, out, ...sides] = process.argv.slice(2);
const PAGES = (process.env.PAGES || "/,/schools").split(",");
const MODES = (process.env.MODES || "light").split(",");
const PORT = 4777;
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((go) => setTimeout(go, ms));

async function call(method, path, body) {
  const res = await fetch(`http://127.0.0.1:${PORT}${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  });
  const { value } = await res.json();
  if (value?.error) throw new Error(`${path}: ${value.error}: ${value.message}`);
  return value;
}
let session = "";
/** Playwright's page, when it is not a simulated iPhone. */
let desk = null;
const js = (script, ...args) =>
  desk
    ? desk.evaluate(([code, given]) => new Function(code)(...given), [script, args])
    : call("POST", `${session}/execute/sync`, { script, args });

const SUSPECTS = {
  "as it is": "",
  "valley held on one picture": "held",
  "no glass (backdrop-filter)":
    "*,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}",
  "no masks": "*,*::before,*::after{-webkit-mask-image:none!important;mask-image:none!important}",
  "no css animations": "*,*::before,*::after{animation:none!important}",
};

/** Counts what the page asks of the graphics chip, from now on. */
const COUNT = `
  window.__asked = { draws: 0, triangles: 0, pixels: 0 };
  if (!window.__counting) {
    window.__counting = true;
    const P = WebGL2RenderingContext.prototype;
    const area = (gl) => { const v = gl.__v || [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight]; return v[2] * v[3]; };
    const viewport = P.viewport;
    P.viewport = function (...a) { this.__v = a; return viewport.apply(this, a); };
    for (const [name, at] of [["drawElements", 1], ["drawArrays", 2], ["drawElementsInstanced", 1], ["drawArraysInstanced", 2]]) {
      const was = P[name];
      P[name] = function (...a) {
        const k = window.__asked;
        k.draws++;
        if (a[0] === 4) k.triangles += (a[at] / 3) * (/Instanced/.test(name) ? a[a.length - 1] : 1);
        return was.apply(this, a);
      };
    }
    const bind = P.clear;
    P.clear = function (...a) { window.__asked.pixels += area(this); return bind.apply(this, a); };
  }`;

async function open(url, mode) {
  if (desk) await desk.goto(url);
  else await call("POST", `${session}/url`, { url });
  await js(`localStorage.setItem("karman-site-theme", arguments[0])`, mode);
  if (desk) await desk.reload();
  else await call("POST", `${session}/refresh`, {});
  for (let i = 0; i < 60; i++) {
    if (await js(`return document.getElementById("ks")?.dataset.valley === "ready"`)) break;
    await wait(500);
  }
  await wait(2500);
  // the cookie note would cover the page: take it away, answering nothing
  await js(`document.querySelectorAll(".kc").forEach((e) => (e.style.display = "none"))`);
}

const cost = (p, night, pixels, down) =>
  js(
    `${COUNT}
    const canvas = document.querySelector("[data-backdrop] canvas");
    const gl = canvas.getContext("webgl2");
    const [p, night, pixels, down] = arguments;
    const px = new Uint8Array(4), a = [], b = [], c = [];
    __flight(p, night, 40, pixels, down); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    window.__asked = { draws: 0, triangles: 0, pixels: 0 };
    __flight(p, night, 40, pixels, down); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const asked = { ...window.__asked };
    for (let i = 0; i < 24; i++) {
      const t0 = performance.now();
      __flight(p, night, 40 + i / 10, pixels, down);
      const t1 = performance.now();
      gl.finish();
      const t2 = performance.now();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t3 = performance.now();
      a.push(t1 - t0); b.push(t2 - t0); c.push(t3 - t0);
    }
    const mid = (x) => +x.sort((m, n) => m - n)[12].toFixed(2);
    return { size: canvas.width + "x" + canvas.height, ...asked, codeMs: mid(a), finishMs: mid(b), realMs: mid(c) };`,
    p,
    night,
    pixels,
    down
  );

const swipe = (from, to, ms) => ({
  actions: [
    {
      type: "pointer",
      id: "finger",
      parameters: { pointerType: "touch" },
      actions: [
        { type: "pointerMove", duration: 0, x: 200, y: from },
        { type: "pointerDown", button: 0 },
        { type: "pointerMove", duration: ms, x: 200, y: to },
        { type: "pointerUp", button: 0 },
        { type: "pause", duration: 260 },
      ],
    },
  ],
});

/** The same finger every time: down the page in flicks, then up again. */
async function finger(downs, ups) {
  if (desk) {
    /* a wheel that slows down as a flick does */
    await desk.mouse.move(200, 500);
    for (let i = 0; i < downs + ups; i++) {
      for (let v = 60; v > 2; v *= 0.93) {
        await desk.mouse.wheel(0, i < downs ? v : -v);
        await wait(8);
      }
      await wait(260);
    }
    return;
  }
  for (let i = 0; i < downs; i++) await call("POST", `${session}/actions`, swipe(620, 160, 170));
  for (let i = 0; i < ups; i++) await call("POST", `${session}/actions`, swipe(180, 640, 170));
}

const WATCH = `${COUNT}
  const w = (window.__watch = { t: [], y: [], px: [], drew: [], on: true });
  const canvas = document.querySelector("[data-backdrop] canvas");
  let draws = 0;
  const tick = (t) => {
    if (!w.on) return;
    w.t.push(t); w.y.push(scrollY); w.px.push(canvas.width * canvas.height);
    w.drew.push(window.__asked.draws - draws); draws = window.__asked.draws;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);`;

function read({ t, y, px, drew }) {
  /* only while the page is moving, and the third of a second after */
  const gaps = [];
  let moved = -1e9;
  let pictures = 0;
  let area = 0;
  let ms = 0;
  for (let i = 1; i < t.length; i++) {
    if (y[i] !== y[i - 1]) moved = t[i];
    if (t[i] - moved > 300) continue;
    gaps.push(t[i] - t[i - 1]);
    ms += t[i] - t[i - 1];
    if (drew[i]) {
      pictures++;
      area += px[i];
    }
  }
  const s = [...gaps].sort((a, b) => a - b);
  const at = (q) => +(s[Math.floor(s.length * q)] ?? 0).toFixed(1);
  return {
    seconds: +(ms / 1000).toFixed(1),
    fps: +((gaps.length * 1000) / ms).toFixed(1),
    mid: at(0.5),
    p95: at(0.95),
    worst: at(0.9999),
    late: +((100 * gaps.filter((g) => g > 25).length) / gaps.length).toFixed(1),
    valleyPerSecond: +((pictures * 1000) / ms).toFixed(1),
    valleyMegapixelsPerSecond: +(area / 1000 / ms).toFixed(1),
    valleySizes: [...new Set(px)].length,
    biggest: Math.max(...px),
  };
}

const results = [];
const note = (row) => {
  results.push(row);
  console.log(JSON.stringify(row));
  writeFileSync(`${out}/scroll-phone.json`, JSON.stringify(results, null, 1));
};

const engine = /^(webkit|chromium)$/.test(udid) && (await import("@playwright/test"))[udid];
const browser =
  engine && (await engine.launch({ args: udid === "chromium" ? ["--use-angle=metal"] : [] }));
const driver = !browser && spawn("safaridriver", ["-p", String(PORT)], { stdio: "inherit" });
if (driver) await wait(3000);
try {
  if (browser) {
    const size = { width: 440, height: 873 };
    desk = await (await browser.newContext({ viewport: size, deviceScaleFactor: 3 })).newPage();
  } else await meet();
  await measure();
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  if (session) await call("DELETE", session).catch(() => {});
  if (driver) {
    try {
      execFileSync("xcrun", ["simctl", "io", udid, "screenshot", `${out}/last.png`]);
    } catch {
      // the simulator is gone already
    }
    driver.kill();
  }
  if (browser) await browser.close();
}

/** Opens Safari on the simulated iPhone. */
async function meet() {
  const made = await call("POST", "/session", {
    capabilities: {
      alwaysMatch: {
        browserName: "Safari",
        platformName: "iOS",
        "safari:useSimulator": true,
        "safari:deviceUDID": udid,
      },
    },
  });
  session = `/session/${made.sessionId}`;
  await call("POST", `${session}/timeouts`, { script: 60_000, pageLoad: 120_000 });
}

async function measure() {
  for (const path of PAGES)
    for (const mode of MODES)
      for (const [i, side] of sides.entries()) {
        const [name, base] = [side.slice(0, side.indexOf("=")), side.slice(side.indexOf("=") + 1)];
        const row = { page: path, mode, side: name };
        await open(base + path, mode);
        if (path === PAGES[0]) {
          if (!i && mode === MODES[0])
            note({
              ...row,
              what: "page",
              ...(await js(
                `return { w: innerWidth, h: innerHeight, dpr: devicePixelRatio, ua: navigator.userAgent }`
              )),
            });
          const night = mode === "dark" ? 1 : 0;
          for (const pixels of [130_000, 210_000, 420_000, 900_000, 1_680_000])
            note({ ...row, what: "cost", where: "top", ...(await cost(0, night, pixels, 0)) });
          note({
            ...row,
            what: "cost",
            where: "half way",
            ...(await cost(0.45, night, 900_000, 0)),
          });
          /* the footer's lake is made ready near the end of the page */
          await js(`__flight(null); scrollTo(0, document.documentElement.scrollHeight)`);
          for (let n = 0; n < 40; n++) {
            if (await js(`return document.getElementById("ks").dataset.lake === "up"`)) break;
            await wait(500);
          }
          await wait(1500);
          for (const pixels of [420_000, 900_000])
            note({ ...row, what: "cost", where: "lake", ...(await cost(0.9, night, pixels, 1)) });
        }
        for (const [suspect, css] of Object.entries(
          process.env.SUSPECTS ? SUSPECTS : { "as it is": "" }
        )) {
          await open(base + path, mode);
          /* let the valley find its size, as someone reading the first screen would */
          await wait(6000);
          if (css === "held") await js(`__flight(0, arguments[0])`, mode === "dark" ? 1 : 0);
          else if (css)
            await js(
              `document.head.append(Object.assign(document.createElement("style"), { textContent: arguments[0] }))`,
              css
            );
          let film = null;
          const file = `${out}/${name}-${path.slice(1) || "home"}-${mode}.mp4`;
          if (process.env.FILMS && !css) {
            film = spawn("xcrun", [
              "simctl",
              "io",
              udid,
              "recordVideo",
              "--codec",
              "h264",
              "--force",
              file,
            ]);
            await wait(2500);
          }
          await js(WATCH);
          const height = await js(`return document.documentElement.scrollHeight / innerHeight`);
          await finger(Math.min(14, Math.ceil(height)), 5);
          await wait(1200);
          const seen = await js(`window.__watch.on = false; return window.__watch`);
          if (film) {
            film.kill("SIGINT");
            await new Promise((go) => film.once("exit", go));
          }
          note({ ...row, what: "scroll", suspect, ...read(seen) });
        }
      }
}
