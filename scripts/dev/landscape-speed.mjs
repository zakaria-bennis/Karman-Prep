// How long the site's valley takes to draw, the old one beside the new one, on the graphics chip of the machine in front
// of you. Both are on one page and take turns, so whatever else the machine is doing slows both alike.
//
//   node scripts/dev/landscape-speed.mjs                 (on a Mac: Chrome, Safari, then the iPhone simulator)
//   node scripts/dev/landscape-speed.mjs --old <commit>  (beside something other than origin/main)
//   node scripts/dev/landscape-speed.mjs --wifi          (prints an address to open on a real phone on the same Wi-Fi)
//   PW_CHROME=<chrome> node scripts/dev/landscape-speed.mjs   (without a graphics card: slow, without the lake, good for comparing only)
//
// The simulator draws with the Mac's own chip: it shows that Safari on iOS is well, not how fast a phone is.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces, tmpdir } from "node:os";
import { extname, join, normalize, resolve } from "node:path";
import { build } from "esbuild";

const args = process.argv.slice(2);
const old = args.includes("--old") ? args[args.indexOf("--old") + 1] : "origin/main";
const wifi = args.includes("--wifi");
const soft = process.env.PW_CHROME;
const here = resolve(import.meta.dirname, "../..");
const PORT = 4870;
/** Pictures in a row for each timing, and how many timings each version gets at each place. */
const [RUN, TURNS] = soft ? [1, 3] : [20, 7];

/** In each version's own page: the valley, and a way to time it. */
const ENTRY = `
import { Flight } from "@/lib/valley/engine";
const soft = location.search.includes("soft");
if (soft) sessionStorage.setItem("karman:valley-soft", "1");
const canvas = document.querySelector("canvas"), room = document.getElementById("room");
let lake = false;
const flight = new Flight(canvas, { still: () => false, night: () => true, room: soft ? undefined : room, onLake: (up) => (lake = up) });
const ok = flight.start();
addEventListener("message", async ({ data, source, origin }) => {
  const say = (m) => source.postMessage(m, origin);
  if (data.ask === "ready") {
    const drawn = await ok;
    for (let t = 0; drawn && !soft && !lake && t < 40; t++) await new Promise((r) => setTimeout(r, 500));
    /* from here on it draws only when it is asked to */
    if (drawn) window.__flight(0, 1, 40, 60000, 0);
    const c = drawn && canvas.getContext("webgl2"), info = c && c.getExtension("WEBGL_debug_renderer_info");
    return say({ drawn, lake, card: c ? c.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : c.RENDERER) : "" });
  }
  const { p, night, down, pixels, run } = data, gl = canvas.getContext("webgl2"), dot = new Uint8Array(4);
  const draw = (i) => window.__flight(p + i * 0.0004, night, 40 + i * 0.05, pixels, down);
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
  draw(0); wait();
  const t0 = performance.now();
  for (let i = 1; i <= run; i++) draw(i);
  wait();
  say({ ms: (performance.now() - t0) / run });
});`;
const INNER = `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden}canvas{position:fixed;inset:0;width:100%;height:100%}#room{position:absolute;left:10%;right:10%;bottom:20%;height:20%}</style><div id=ks></div><canvas></canvas><div id=room></div><script type=module src=/entry.js></script>`;
const OUTER = `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#222;color:#fff;font:16px system-ui}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}p{position:fixed;left:16px;top:16px;z-index:2;margin:0;background:#000a;padding:8px 12px;border-radius:8px}</style><p>Starting</p><script type=module>
const p = document.querySelector("p"), q = location.search;
const frame = async (port) => { const f = document.createElement("iframe"); const at = "http://" + location.hostname + ":" + port; f.src = at + "/" + q; document.body.append(f); await new Promise((r) => (f.onload = r));
  const ask = (m) => new Promise((r) => { const on = (e) => { if (e.source === f.contentWindow) { removeEventListener("message", on); r(e.data); } }; addEventListener("message", on); f.contentWindow.postMessage(m, at); });
  return { f, ask }; };
const both = { old: await frame(${PORT + 1}), new: await frame(${PORT + 2}) };
const ready = {}; for (const k in both) ready[k] = await both[k].ask({ ask: "ready" });
const phone = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700;
const soft = q.includes("soft"), rest = soft ? 60000 : phone ? 900000 : 3000000, moving = soft ? 60000 : phone ? 300000 : 1300000;
const places = [["opening, dark", 0, 1, 0, rest], ["opening, light", 0, 0, 0, rest], ["scrolling, near the village", .36, 1, 0, moving], ["scrolling, further up", .62, 1, 0, moving]];
if (ready.old.lake && ready.new.lake) places.push(["the footer's lake", .9, 1, 1, rest]);
const rows = []; const middle = (a) => a.sort((x, y) => x - y)[a.length >> 1];
for (const [name, at, night, down, pixels] of ready.old.drawn && ready.new.drawn ? places : []) {
  const ms = { old: [], new: [] };
  for (let n = 0; n <= ${TURNS}; n++) for (const k of n % 2 ? ["new", "old"] : ["old", "new"]) {
    p.textContent = "Timing: " + name; both[k].f.style.zIndex = 1; both[k === "old" ? "new" : "old"].f.style.zIndex = 0;
    await new Promise((r) => setTimeout(r, 30));
    const got = await both[k].ask({ p: at, night, down, pixels, run: ${RUN} }); if (n) ms[k].push(got.ms);
  }
  rows.push([name, middle(ms.old), middle(ms.new)]);
}
p.textContent = "Done. The numbers are in the terminal.";
fetch("/result", { method: "POST", body: JSON.stringify({ rows, ready, phone, size: [innerWidth, innerHeight], agent: navigator.userAgent }) });
</script>`;

const TYPES = {
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".bin": "application/octet-stream",
};
/** One version, built from the files in `root`, on a port of its own: each asks for /valley/… by the same name. */
async function serve(root, port) {
  const out = await build({
    stdin: { contents: ENTRY, resolveDir: join(root, "src"), loader: "ts", sourcefile: "speed.ts" },
    bundle: true,
    write: false,
    format: "esm",
    minify: true,
    tsconfig: join(root, "tsconfig.json"),
    define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".css": "empty" },
    nodePaths: [join(here, "node_modules")],
  });
  const js = out.outputFiles[0].text;
  const files = join(root, "public");
  return listen(port, (path, _, res) => {
    if (path === "/entry.js") return res.setHeader("content-type", TYPES[".js"]).end(js);
    const file = normalize(join(files, path));
    if (path.startsWith("/valley/") && file.startsWith(files) && existsSync(file))
      return res
        .setHeader("content-type", TYPES[extname(file)] ?? "text/plain")
        .end(readFileSync(file));
    if (path === "/") return res.setHeader("content-type", "text/html").end(INNER);
    res.writeHead(404).end();
  });
}
const listen = (port, answer) =>
  new Promise((done) => {
    const server = createServer((req, res) =>
      answer(new URL(req.url, "http://x").pathname, req, res)
    );
    server.listen(port, wifi ? "0.0.0.0" : "localhost", () => done(server));
  });

let told = () => {};
const table = ({ rows, ready, size, agent }, name) => {
  console.log(`\n${name}: ${size.join(" x ")}, ${ready.new.card || "no graphics card found"}`);
  if (!rows.length) return console.log("  The valley could not be drawn here.", agent);
  console.log(`  ${"one picture, in ms".padEnd(30)}${"old".padStart(8)}${"new".padStart(8)}`);
  for (const [what, a, b] of rows)
    console.log(
      `  ${what.padEnd(30)}${a.toFixed(2).padStart(8)}${b.toFixed(2).padStart(8)}   ${b > a ? "+" : ""}${Math.round((b / a - 1) * 100)}%`
    );
};
/** Opens the page with `open`, and waits for its numbers. */
async function time(name, open, seconds = 180) {
  let timer;
  const answer = new Promise((done) => {
    told = done;
    timer = setTimeout(() => done(null), seconds * 1000);
  });
  const close = await open(`http://localhost:${PORT}/${soft ? "?soft" : ""}`);
  const got = await answer;
  clearTimeout(timer);
  if (got) table(got, name);
  else console.log(`\n${name}: no answer in ${seconds} seconds.`);
  await close?.();
}
const run = (command, ...rest) => execFileSync(command, rest, { encoding: "utf8" });

/** An iPhone simulator that is on, or else the last one there is, turned on. */
function simulator() {
  const { devices } = JSON.parse(run("xcrun", "simctl", "list", "devices", "available", "-j"));
  const phones = Object.values(devices)
    .flat()
    .filter((d) => d.name.startsWith("iPhone"));
  const on = phones.find((d) => d.state === "Booted");
  const phone = on ?? phones.at(-1);
  if (!phone) throw new Error("no iPhone simulator");
  if (!on) run("xcrun", "simctl", "bootstatus", phone.udid, "-b");
  try {
    run("open", "-a", "Simulator");
  } catch {
    /* its window is only for looking at: the phone is on without it */
  }
  return phone;
}

const was = mkdtempSync(join(tmpdir(), "landscape-old-"));
const servers = [];
try {
  const tar = execFileSync("git", ["archive", old, "src", "public/valley", "tsconfig.json"], {
    cwd: here,
    maxBuffer: 2 ** 30,
  });
  execFileSync("tar", ["-x", "-C", was], { input: tar });
  servers.push(await serve(was, PORT + 1), await serve(here, PORT + 2));
  servers.push(
    await listen(PORT, async (path, req, res) => {
      if (path !== "/result") return res.setHeader("content-type", "text/html").end(OUTER);
      let text = "";
      for await (const part of req) text += part;
      res.end();
      told(JSON.parse(text));
    })
  );
  console.log(
    `old: ${old} (${run("git", "-C", here, "rev-parse", "--short", old).trim()})   new: this folder`
  );
  if (wifi) {
    const at = Object.values(networkInterfaces())
      .flat()
      .find((i) => i.family === "IPv4" && !i.internal);
    console.log(`Open http://${at?.address}:${PORT}/ on the phone. Waiting ten minutes.`);
    await time("The phone", async () => {}, 600);
  } else if (soft || process.platform !== "darwin") {
    const { chromium } = await import("playwright");
    await time(
      "Chrome, here",
      async (url) => {
        const browser = await chromium.launch({
          executablePath: soft,
          args: soft
            ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
            : ["--ignore-gpu-blocklist"],
        });
        const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        page.on("pageerror", (e) => console.log("page error:", String(e).slice(0, 300)));
        await page.goto(url);
        return () => browser.close();
      },
      900
    );
  } else {
    if (existsSync("/Applications/Google Chrome.app"))
      await time("Chrome", async (url) => void run("open", "-a", "Google Chrome", url));
    await time("Safari", async (url) => void run("open", "-a", "Safari", url));
    try {
      const phone = simulator();
      await time(
        `${phone.name} simulator`,
        async (url) => void run("xcrun", "simctl", "openurl", phone.udid, url)
      );
    } catch (e) {
      console.log(`\niPhone simulator: skipped (${String(e.message).split("\n")[0]}).`);
    }
  }
} finally {
  for (const s of servers) s.close();
  rmSync(was, { recursive: true, force: true });
}
process.exit(0);
