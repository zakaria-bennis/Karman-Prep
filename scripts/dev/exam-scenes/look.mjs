// Looks at an exam scene by itself, without the site: under the card's real words, button and shade, on a laptop's
// card and a phone's. Run from the repository:
//   node scripts/dev/exam-scenes/look.mjs <scene> <night|day> sheet [out.png]   both cards at 6, 4, 2 and 0 days left
//   node scripts/dev/exam-scenes/look.mjs <scene> <night|day> strip [out.png]   the laptop's card through 12 seconds
//   node scripts/dev/exam-scenes/look.mjs <scene> <night|day> film <laptop|phone> <out.mp4> [seconds]
//   node scripts/dev/exam-scenes/look.mjs <scene> <night|day> still             writes still-<light>.webp
//   node scripts/dev/exam-scenes/look.mjs <scene> <night|day> check             contrast, picture weight, cost
// EXAM=7 before it puts that number in the title. FRESH=1 opens the card anew on each day of a film, as a student does.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";

const root = process.cwd();
const need = createRequire(join(root, "package.json"));
const { build } = need("esbuild");
const { chromium } = need("@playwright/test");
const [id, light, what = "sheet", ...rest] = process.argv.slice(2);
const FOLDER = "src/app/dashboard/student/_portal/exam-scenes";
const CARDS = { laptop: [1324, 148, 1.45], phone: [366, 104, 2] };
const CHROME = "/opt/pw-browsers/chromium";

const bundle = async (scene, half) =>
  (
    await build({
      stdin: {
        contents: `import { Stage } from "./stage"; import { open } from "./${scene}/${half}"; Object.assign(window, { Stage, open });`,
        resolveDir: join(root, FOLDER),
        loader: "ts",
      },
      bundle: true,
      write: false,
      format: "iife",
      tsconfig: join(root, "tsconfig.json"),
      logLevel: "error",
    })
  ).outputFiles[0].text;

const font = (name) => {
  const at = execFileSync("git", ["ls-files", `*${name}*.woff2`], { encoding: "utf8" }).split(
    "\n"
  )[0];
  return at ? readFileSync(join(root, at)).toString("base64") : "";
};
const page = (card) => {
  const phone = card === "phone";
  const night = light === "night";
  const haze = night ? "4 8 22" : "238 244 252";
  const shade = night
    ? phone
      ? `rgb(${haze}/.5),rgb(${haze}/.4) 32%,transparent 60%`
      : `rgb(${haze}/.5),rgb(${haze}/.42) 24%,transparent 52%`
    : phone
      ? `rgb(${haze}/.76),rgb(${haze}/.7) 32%,rgb(${haze}/0) 56%`
      : `rgb(${haze}/.76),rgb(${haze}/.7) 26%,rgb(${haze}/0) 54%`;
  return `<!doctype html><style>
@font-face{font-family:T;src:url(data:font/woff2;base64,${font("oung")})}
@font-face{font-family:H;src:url(data:font/woff2;base64,${font("anken")})}
*{box-sizing:border-box;margin:0}body{background:#fffef9}
section{position:relative;width:100vw;height:100vh;border-radius:16px;overflow:hidden;display:flex;align-items:center;padding:0 ${phone ? 14 : 24}px 0 ${phone ? 20 : 26}px;color:${night ? "#fff8e6" : "#10203c"}}
canvas{position:absolute;inset:0;width:100%;height:100%}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,${shade})}
.w,button{position:relative}h2{font:400 ${phone ? 20 : 28}px T,serif}p{font:500 ${phone ? 13 : 15}px H,sans-serif;margin-top:6px}
button{margin-left:auto;border:0;font:600 16px H,sans-serif}
.early{min-width:${phone ? 130 : 234}px;height:${phone ? 56 : 60}px;border-radius:14px;color:inherit;background:${night ? "rgb(6 10 28/.52)" : "rgb(255 248 240/.42)"};border:1px solid ${night ? "rgb(255 255 255/.42)" : "rgb(16 32 60/.38)"}}
.go{min-width:118px;height:44px;border-radius:12px;background:${night ? "#f9b549" : "#e8901c"};color:#2a1500}
</style><section><canvas></canvas><div class=shade></div><div class=w><h2></h2><p></p></div><button></button></section>`;
};

const browser = await chromium.launch({
  executablePath: existsSync(CHROME) ? CHROME : undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const loaded = new Map();
/** A card with the scene open on it. */
async function open(card, { scene = id, half = light, sharp } = {}) {
  const [width, height, scale] = CARDS[card];
  const tab = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: sharp ?? scale,
  });
  tab.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 600)));
  await tab.route("**/*", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: page(card) });
    const file = join(root, "public", pathname);
    if (!existsSync(file)) return route.fulfill({ status: 404 });
    loaded.set(`${card} ${pathname}`, statSync(file).size);
    const type = { ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png" }[
      extname(file)
    ];
    return route.fulfill({
      body: readFileSync(file),
      contentType: type ?? "application/octet-stream",
    });
  });
  await tab.goto("http://scene.local/");
  await tab.addScriptTag({ content: await bundle(scene, half) });
  await tab.evaluate(async (exam) => {
    window.exam = exam;
    const canvas = document.querySelector("canvas");
    const sharp = Math.min(devicePixelRatio, 2, Math.sqrt(1e6 / (innerWidth * innerHeight)));
    canvas.width = Math.round(innerWidth * sharp);
    canvas.height = Math.round(innerHeight * sharp);
    const stage = new window.Stage(canvas);
    const painter = await window.open(stage);
    // as on the site: it opens at 21 seconds, and what is shown goes softly after what is true
    window.paint = (left, t) => {
      const early = left > 0;
      const phone = innerWidth < 600;
      document.querySelector("h2").textContent =
        (phone ? "Exam " : "Full-length exam ") + window.exam;
      document.querySelector("p").textContent = early ? `Due Sunday  ${left}d 0h` : "";
      const button = document.querySelector("button");
      button.textContent = early ? "Start anyway" : "Start exam";
      button.className = early ? "early" : "go";
      painter.paint({ t: 21 + t, near: 1 - left / 7 });
    };
    window.near = (near, t) => painter.paint({ t: 21 + t, near });
    window.wait = () => {
      const gl = canvas.getContext("webgl2");
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    };
  }, process.env.EXAM ?? "3");
  return tab;
}
/** Plays on for some seconds, so a scene that lives from picture to picture (water, a flock) is as it would be. */
const play = (tab, left, from, seconds, fps = 12) =>
  tab.evaluate(
    ([left, from, n, fps]) => {
      for (let i = 0; i < n; i++) window.paint(left, from + (i + 1) / fps);
    },
    [left, from, Math.max(1, Math.round(seconds * fps)), fps]
  );
const work = mkdtempSync(join(tmpdir(), "scene-"));
const shot = async (tab, name) => {
  const path = join(work, `${name}.png`);
  await tab.screenshot({ path });
  return path;
};

if (what === "sheet") {
  const shots = {};
  await Promise.all(
    ["laptop", "phone"].map(async (card) => {
      shots[card] = [];
      for (const left of [6, 4, 2, 0]) {
        // each day is opened afresh, as a student opens the page
        const tab = await open(card);
        await play(tab, left, 0, 2);
        shots[card].push(await shot(tab, `${card}${left}`));
        await tab.close();
      }
    })
  );
  const out = resolve(rest[0] ?? `/tmp/${id}-${light}.png`);
  execFileSync("montage", [
    ...shots.laptop,
    "-tile",
    "1x",
    "-geometry",
    "1500x+0+4",
    join(work, "a.png"),
  ]);
  execFileSync("montage", [
    ...shots.phone,
    "-tile",
    "2x",
    "-geometry",
    "746x+2+4",
    join(work, "b.png"),
  ]);
  execFileSync("convert", [join(work, "a.png"), join(work, "b.png"), "-append", out]);
  console.log(out);
} else if (what === "strip") {
  const tab = await open("laptop");
  const shots = [];
  for (let i = 0; i < 9; i++) {
    await play(tab, 0, i * 1.5, 1.5);
    shots.push(await shot(tab, `s${i}`));
  }
  const out = resolve(rest[0] ?? `/tmp/${id}-${light}-strip.png`);
  execFileSync("montage", [...shots, "-tile", "1x", "-geometry", "1500x+0+4", out]);
  console.log(out);
} else if (what === "film") {
  const [card, out, seconds = "12"] = rest;
  let tab = await open(card);
  const n = Math.round(Number(seconds) * 24);
  let near = 1 / 7;
  let last = 6;
  await tab.evaluate(() => window.paint(6, 0));
  for (let i = 0; i < n; i++) {
    const left = [6, 4, 2, 0][Math.min(3, Math.floor((i / n) * 4))];
    if (process.env.FRESH && left !== last) {
      await tab.close();
      tab = await open(card);
      await play(tab, left, i / 24 - 2, 2);
      near = 1 - left / 7;
    }
    last = left;
    near += (1 - left / 7 - near) * 0.07;
    await tab.evaluate(
      ([left, near, t]) => {
        window.paint(left, t);
        window.near(near, t);
        // the words and the button are only sure to be in the picture once the browser has drawn it
        return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      },
      [left, near, i / 24]
    );
    await tab.screenshot({
      path: join(work, `${String(i).padStart(4, "0")}.jpg`),
      type: "jpeg",
      quality: 94,
    });
  }
  const even = "scale=trunc(iw/2)*2:trunc(ih/2)*2";
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-framerate",
    "24",
    "-i",
    join(work, "%04d.jpg"),
    "-vf",
    even,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "21",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    resolve(out),
  ]);
  console.log(out, n);
} else if (what === "still") {
  const tab = await open("laptop", { sharp: 1.2 });
  await play(tab, 0, 0, 2);
  await tab.addStyleTag({
    content: "section{border-radius:0}.shade,.w,button{display:none!important}",
  });
  const out = `public/exam-scenes/${id}/still-${light}.webp`;
  execFileSync("convert", [await shot(tab, "still"), "-quality", "72", out]);
  console.log(out, statSync(out).size);
} else if (what === "check") {
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const bright = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  for (const card of ["laptop", "phone"]) {
    const worst = {};
    for (const left of [6, 2, 0]) {
      const tab = await open(card, { sharp: 1 });
      for (let k = 0; k < 4; k++) {
        await play(tab, left, k * 2, 2, 8);
        const boxes = await tab.evaluate(() =>
          [...document.querySelectorAll("h2,p,button")]
            .filter((x) => x.textContent)
            .map((x) => {
              const r = document.createRange();
              r.selectNodeContents(x);
              const { x: left, y, width, height } = r.getBoundingClientRect();
              return {
                name: x.tagName,
                box: [left, y, width, height].map(Math.floor),
                ink: getComputedStyle(x)
                  .color.match(/[\d.]+/g)
                  .map(Number),
              };
            })
        );
        const hide = await tab.addStyleTag({ content: "h2,p,button{color:transparent!important}" });
        const url = `data:image/png;base64,${readFileSync(await shot(tab, "c")).toString("base64")}`;
        await hide.evaluate((x) => x.remove());
        const pixels = await tab.evaluate(
          async ([url, boxes]) => {
            const i = new Image();
            i.src = url;
            await i.decode();
            const c = new OffscreenCanvas(i.width, i.height).getContext("2d");
            c.drawImage(i, 0, 0);
            return boxes.map((b) => [...c.getImageData(...b).data]);
          },
          [url, boxes.map((b) => b.box)]
        );
        boxes.forEach(({ name, ink }, i) => {
          const f = bright(...ink);
          const all = [];
          for (let j = 0; j < pixels[i].length; j += 4) {
            const b = bright(pixels[i][j], pixels[i][j + 1], pixels[i][j + 2]);
            all.push((Math.max(f, b) + 0.05) / (Math.min(f, b) + 0.05));
          }
          all.sort((a, b) => a - b);
          const key = `${{ H2: "title", P: "due", BUTTON: "button" }[name]}@${left}`;
          worst[key] = Math.min(worst[key] ?? 99, all[Math.floor(all.length * 0.01)]);
        });
      }
      await tab.close();
    }
    const low = Math.min(...Object.values(worst));
    console.log(
      `contrast ${card} ${low >= 4.5 ? "OK" : "TOO LOW"} (bar 4.5):`,
      Object.entries(worst)
        .map(([k, v]) => `${k} ${v.toFixed(1)}`)
        .join(", ")
    );
    const weight = [...loaded].filter(([k]) => k.startsWith(card));
    const sum = weight.reduce((s, [, n]) => s + n, 0) / 1024;
    console.log(
      `weight ${card} ${sum.toFixed(0)} KB (at most ${card === "phone" ? 150 : 300}):`,
      weight.map(([k, n]) => `${k.split("/").pop()} ${(n / 1024).toFixed(0)}`).join(", ")
    );
  }
  // what one picture costs, against the northern lights by night on the same machine at the same moment
  const cost = async (tab) =>
    tab.evaluate(() => {
      const times = [];
      for (let i = 0; i < 14; i++) {
        const a = performance.now();
        window.near(1, 3 + i / 60);
        window.wait();
        times.push(performance.now() - a);
      }
      return times.sort((a, b) => a - b)[4];
    });
  for (const [card, most] of [
    ["phone", 1.6],
    ["laptop", 2.5],
  ]) {
    const mine = await open(card);
    const theirs = await open(card, { scene: "northern-lights", half: "night" });
    const [a, b] = [await cost(mine), await cost(theirs)];
    await Promise.all([mine.close(), theirs.close()]);
    console.log(
      `cost ${card} ${(a / b).toFixed(2)} times the northern lights (at most ${most})`,
      a.toFixed(0),
      b.toFixed(0)
    );
  }
}
await browser.close();
rmSync(work, { recursive: true, force: true });
