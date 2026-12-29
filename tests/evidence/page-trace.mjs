// What holds a page still: for each named page (pages.mjs), opened once as a laptop in Chromium on a production
// build, the stretches the page could not answer (long tasks), which canvas asked for 3D drawing and how long its
// calls took, and the code that used the most processor time, each with a piece of its text so it can be found in
// the source. Run by page-trace.yml. The runner has no graphics card: 3D is drawn on the processor, as on an old
// computer or a remote desktop.
// Usage: node tests/evidence/page-trace.mjs <base url> <name,name,...> [seconds to watch]
import { chromium } from "@playwright/test";
import { PAGES } from "./pages.mjs";

const [base = "http://localhost:3100", names = "", seconds = "16"] = process.argv.slice(2);
const pages = PAGES.filter((p) => names.split(",").includes(p.name));

function watch() {
  const seen = (window.__trace = { long: [], gl: {}, canvases: [] });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries())
      seen.long.push([Math.round(e.startTime), Math.round(e.duration)]);
  }).observe({ type: "longtask", buffered: true });
  const label = (canvas) => {
    const path = [];
    for (let el = canvas; el && el !== document.body && path.length < 4; el = el.parentElement)
      path.push(
        `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${
          typeof el.className === "string" && el.className
            ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}`
            : ""
        }`
      );
    return path.join(" < ") || "(not on the page)";
  };
  const labels = new WeakMap();
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const context = get.call(this, kind, ...rest);
    if (context && !labels.has(context)) {
      labels.set(context, { canvas: this, kind });
      seen.canvases.push({ kind, at: Math.round(performance.now()), canvas: this });
    }
    return context;
  };
  const CALLS = [
    "drawArrays",
    "drawElements",
    "texImage2D",
    "texSubImage2D",
    "readPixels",
    "linkProgram",
    "compileShader",
    "getProgramParameter",
    "getShaderParameter",
    "finish",
    "clientWaitSync",
    "drawImage",
    "getImageData",
    "putImageData",
    "fill",
    "stroke",
  ];
  for (const Kind of [
    window.WebGL2RenderingContext,
    window.WebGLRenderingContext,
    window.CanvasRenderingContext2D,
  ])
    for (const call of CALLS) {
      const real = Kind?.prototype[call];
      if (!real) continue;
      Kind.prototype[call] = function (...rest) {
        const at = performance.now();
        const out = real.apply(this, rest);
        const took = performance.now() - at;
        const who = labels.get(this);
        const key = `${who ? `${who.kind}: ${label(who.canvas)}` : "?"} | ${call}`;
        const sum = (seen.gl[key] ??= { ms: 0, calls: 0 });
        sum.ms += took;
        sum.calls++;
        return out;
      };
    }
  window.__traceLabels = () =>
    seen.canvases.map(
      (c) => `${c.at} ms ${c.kind} ${c.canvas.width}x${c.canvas.height}: ${label(c.canvas)}`
    );
}

const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const texts = new Map();
for (const { name, path, as } of pages) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  if (as) await context.addCookies([{ name: "kp-dev-as", value: as, url: base }]);
  await context.addInitScript(watch);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
  await cdp.send("Profiler.start");
  await page.goto(base + path, { waitUntil: "commit" });
  await page.waitForTimeout(Number(seconds) * 1000);
  const { profile } = await cdp.send("Profiler.stop");
  const seen = await page.evaluate(() => ({
    long: window.__trace.long,
    gl: window.__trace.gl,
    canvases: window.__traceLabels(),
  }));
  console.log(`\n===== ${name} ${path}`);
  console.log(`long tasks [start ms, ms]: ${JSON.stringify(seen.long.filter((l) => l[1] > 200))}`);
  console.log(`canvases:\n  ${seen.canvases.join("\n  ")}`);
  const calls = Object.entries(seen.gl)
    .filter(([, v]) => v.ms > 30)
    .sort((a, b) => b[1].ms - a[1].ms)
    .slice(0, 14);
  console.log(`drawing calls over 30 ms in all:`);
  for (const [key, v] of calls) console.log(`  ${Math.round(v.ms)} ms in ${v.calls} calls: ${key}`);

  // the processor's time, by the code it was in (itself, not what it called)
  const by = new Map(profile.nodes.map((n) => [n.id, n]));
  const up = new Map();
  for (const n of profile.nodes) for (const child of n.children ?? []) up.set(child, n.id);
  const self = new Map();
  profile.samples.forEach((id, i) =>
    self.set(id, (self.get(id) ?? 0) + profile.timeDeltas[i] / 1000)
  );
  const top = [...self]
    .filter(([id]) => !/^\((idle|program)\)$/.test(by.get(id).callFrame.functionName))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);
  console.log(`most processor time, by code:`);
  for (const [id, ms] of top) {
    // the first frame up the stack that is the site's own code, and a piece of its text
    let frame = null;
    for (let at = id; at && !frame; at = up.get(at)) {
      const f = by.get(at).callFrame;
      if (f.url.includes("/_next/")) frame = f;
    }
    let text = "";
    if (frame) {
      if (!texts.has(frame.url))
        texts.set(frame.url, await (await fetch(frame.url)).text().catch(() => ""));
      const line = texts.get(frame.url).split("\n")[frame.lineNumber] ?? "";
      text = line.slice(Math.max(0, frame.columnNumber - 60), frame.columnNumber + 240);
    }
    const f = by.get(id).callFrame;
    console.log(
      `  ${Math.round(ms)} ms ${f.functionName || "(anonymous)"} ${f.url.split("/").pop().split("?")[0]}:${f.lineNumber}:${f.columnNumber}${
        frame
          ? `\n      in ${frame.url.split("/").pop().split("?")[0]}:${frame.lineNumber}:${frame.columnNumber} «${text.replace(/\s+/g, " ")}»`
          : ""
      }`
    );
  }
  await context.close();
}
await browser.close();
