// One figure of the museum, close up and at exact moments of its story, on the running dev server (BASE).
//
//   node scripts/dev/museum/figure.mjs sheet <out.jpg> <study> <day|dusk> <view> <seconds,...> [columns]   moments side by side
//   node scripts/dev/museum/figure.mjs film <out.mp4> <study> <day|dusk> <view> <from> <to> [pictures a second] [speed]
//
//   node scripts/dev/museum/figure.mjs told <folder> <study> day hall     every picture of its story in numbers, for works/clip.py
//
// <view>: "hall" (where a visitor stands), or x,y,z,atX,atY,atZ,tall in the bay's own meters: x right, y up, z off the wall;
// tall is half the picture's height at one meter. SIZE=960x640. Every picture is drawn for its own moment, however slow the
// computer, so a film runs at its true speed.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE ?? "http://localhost:3372";
const CARD = process.platform === "darwin";
const WORKS = "retrieval mixed steps spacing review tutoring ai".split(" ");
const [what, out, study, mode, view, ...rest] = process.argv.slice(2);
const [width, height] = (process.env.SIZE ?? "960x640").split("x").map(Number);
const stop = WORKS.indexOf(study) + 1;
if (!stop) throw new Error(`no study ${study}`);

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: CARD
    ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
    : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({ viewport: { width, height } });
await context.addCookies([{ name: "karman_replay_consent", value: "no", url: BASE }]);
const page = await context.newPage();
await page.addInitScript(
  ([m, card]) => {
    localStorage.setItem("karman-site-theme", m);
    if (!card) sessionStorage.setItem("karman:valley-soft", "1");
  },
  [mode === "dusk" ? "dark" : "light", CARD]
);
await page.goto(`${BASE}/research#${study}`, { waitUntil: "domcontentloaded" });
await page.addStyleTag({
  content:
    "nextjs-portal{display:none!important}.ks :is(.hd,.gl-pin,.gl-pin *,.gl-rail,.gl-leave,.theme){visibility:hidden!important}",
});
await page.waitForFunction(() => document.getElementById("ks")?.dataset.gallery === "ready", null, {
  timeout: 60_000,
});
const eye = view === "hall" ? undefined : view.split(",").map(Number);
const draw = (seconds) =>
  page.evaluate(
    (a) => window.__walk(...a),
    [stop, mode === "day" ? 1 : 0, seconds, undefined, undefined, eye]
  );
/* until this exhibit itself stands: before that the hall shows a photograph of it */
const here = async () => {
  await draw(1);
  return page.evaluate((key) => window.__walk.museum.has(key), study);
};
const end = Date.now() + 180_000;
while (!(await here())) {
  if (Date.now() > end) throw new Error(`${study} did not come`);
  await page.waitForTimeout(150);
}

/* What stands where, picture by picture, as the page itself plays it: every shape once, and for each picture whether it
   shows, how it is moved and how its bones lie; a shape made anew each time (cloth, a stem) is written out in full. */
if (what === "told") {
  mkdirSync(out, { recursive: true });
  const told = await page.evaluate(
    async ([key, FPS]) => {
      const { museum } = window.__walk;
      const work = museum.works.get(key);
      const all = [];
      work.stage.group.traverse((m) => {
        const u = m.material?.uniforms;
        const d = m.material?.defines ?? {};
        if (
          m.isMesh &&
          u?.uMove &&
          m.geometry.index &&
          !("LEAF" in d) &&
          m.geometry !== work.stage.canvas
        )
          all.push({ m, u, d, first: m.geometry.attributes.position.version });
      });
      const text = (a) => {
        const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
        let s = "";
        for (let i = 0; i < b.length; i += 32768)
          s += String.fromCharCode(...b.subarray(i, i + 32768));
        return btoa(s);
      };
      const plain = (a) => {
        const f = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++)
          for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k);
        return f;
      };
      const count = Math.round(work.exhibit.long * FPS);
      museum.show(key, 2);
      museum.show(key, 3);
      const fit = work.stage.shared.uFit.value.toArray();
      const parts = all.map(({ m, u, d, first }) => {
        const { position, normal, bones, weights, heart, slim, tone } = m.geometry.attributes;
        const anew = position.version > first;
        const part = {
          name: m.geometry.name,
          defines: Object.keys(d),
          clear: m.material.transparent,
          anew,
          n: position.count,
        };
        part.index = text(new Uint32Array(m.geometry.index.array));
        if (!anew) {
          part.position = text(plain(position));
          part.normal = text(plain(normal));
        }
        if (u.uBones)
          Object.assign(part, {
            joints: u.uBones.value.length / 12,
            bones: text(plain(bones)),
            weights: text(plain(weights)),
          });
        if (heart) Object.assign(part, { heart: text(plain(heart)), tone: text(plain(tone)) });
        if (slim) part.slim = text(plain(slim));
        /* how it gives as it moves (shapes.ts, Soft): its few shapes; how much of each comes with the film */
        if (u.uSoft)
          Object.assign(part, { soft: text(u.tSoft.value.image.data), rows: u.uRows.value });
        return part;
      });
      const kept = all.map(() => ({
        show: [],
        move: [],
        bones: [],
        grow: [],
        full: [],
        much: [],
        pick: [],
        position: [],
      }));
      for (let f = 0; f < count; f++) {
        museum.show(key, f / FPS + 1.6);
        all.forEach(({ m, u }, i) => {
          const k = kept[i];
          k.show.push(m.visible ? 1 : 0);
          const e = u.uMove.value.elements;
          k.move.push(e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]);
          if (u.uBones) for (const v of u.uBones.value) k.bones.push(v);
          if (u.uGrow) k.grow.push(u.uGrow.value);
          if (u.uFull) for (const v of u.uFull.value) k.full.push(v);
          if (u.uSoft) {
            for (const v of u.uSoft.value) k.much.push(v);
            k.pick.push(...u.uPick.value);
          }
          if (parts[i].anew)
            for (const v of m.geometry.attributes.position.array) k.position.push(v);
        });
        if (f % 60 === 0) await new Promise((on) => setTimeout(on));
      }
      return {
        fit,
        count,
        FPS,
        from: 1.6,
        parts: parts.map((p, i) => ({
          ...p,
          film: Object.fromEntries(
            Object.entries(kept[i])
              .filter(([, a]) => a.length)
              .map(([k, a]) => [k, text(Float32Array.from(a))])
          ),
        })),
      };
    },
    [study, Number(rest[0] ?? 30)]
  );
  writeFileSync(join(out, `${study}.json`), JSON.stringify(told));
  console.log(
    study,
    told.count,
    "pictures",
    told.parts.map((p) => `${p.name || "made"}${p.anew ? "*" : ""} ${p.n}`).join(", ")
  );
  await browser.close();
  process.exit();
}

const dir = mkdtempSync(join(tmpdir(), "figure-"));
let n = 0;
const keep = async (seconds) => {
  await draw(seconds);
  const path = join(dir, `${String(n++).padStart(4, "0")}.jpg`);
  await page.screenshot({ path, type: "jpeg", quality: 92 });
};
const ffmpeg = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args]);
if (what === "sheet") {
  const times = rest[0].split(",").map(Number);
  const columns = Number(rest[1] ?? Math.min(4, times.length));
  for (const t of times) await keep(t);
  const tile = `tile=${columns}x${Math.ceil(n / columns)}`;
  ffmpeg("-i", join(dir, "%04d.jpg"), "-vf", tile, "-frames:v", "1", "-q:v", "3", out);
} else {
  const [from, to, rate = 15, speed = 1] = rest.map(Number);
  for (let t = from; t < to; t += speed / rate) await keep(t);
  const even = "scale=trunc(iw/2)*2:trunc(ih/2)*2";
  ffmpeg(
    ...["-framerate", String(rate), "-i", join(dir, "%04d.jpg"), "-vf", even],
    ...["-pix_fmt", "yuv420p", "-crf", "26", "-movflags", "+faststart", out]
  );
}
rmSync(dir, { recursive: true });
await browser.close();
