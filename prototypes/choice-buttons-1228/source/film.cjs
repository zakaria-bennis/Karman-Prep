// A film of crossing C out and bringing it back, drawn frame by frame (30 a second) so it is smooth on
// any computer. node film.cjs <idea> <work folder> <out.mp4>
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const [idea, work, out] = process.argv.slice(2);
const DT = 1000 / 30;
(async () => {
  fs.mkdirSync(work, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(`http://127.0.0.1:4331/?idea=${idea}&q=math&mode=dark`);
  await p.waitForSelector("[data-idea]");
  await p.waitForTimeout(4000);
  await p.clock.setFixedTime(Date.now()); // the quiz's clock stands still
  await p.addStyleTag({ content: '[class*="world"] canvas{visibility:hidden}#hand{position:fixed;z-index:999;left:0;top:0;pointer-events:none;filter:drop-shadow(0 1px 2px #0008)}' });
  await p.evaluate(() => {
    const h = document.createElement("div");
    h.id = "hand";
    h.innerHTML = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2v21l5.500-5 3.700 8.500 4-1.800-3.700-8.200H20z" fill="#fff" stroke="#111" stroke-width="1.600" stroke-linejoin="round"/></svg>';
    document.body.append(h);
    const t = new Map();
    // moves every running change on by one frame; true while any still runs
    window.frame = (dt) => {
      let live = 0;
      for (const a of document.getAnimations()) {
        const end = a.effect.getComputedTiming().endTime;
        if (!Number.isFinite(end)) continue;
        a.pause();
        const now = (t.get(a) ?? 0) + dt;
        t.set(a, now);
        if (now >= end) a.finish();
        else { a.currentTime = now; live++; }
      }
      return live > 0;
    };
  });
  const box = await p.locator('[data-cross="C"]').boundingBox();
  const on = [box.x + box.width * 0.8, box.y + box.height * 0.78];
  const off = [1180, 640];
  let at = off, n = 0;
  const list = [];
  const snap = async () => {
    const f = `${work}/${String(n++).padStart(4, "0")}.png`;
    await p.screenshot({ path: f });
    list.push([f, 1]);
  };
  const move = async (to, ms) => {
    const from = at, k = Math.round(ms / DT);
    for (let i = 1; i <= k; i++) {
      const e = i / k, s = e * e * (3 - 2 * e);
      at = [from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s];
      await p.mouse.move(...at);
      await p.evaluate(([x, y]) => { document.getElementById("hand").style.transform = `translate(${x - 3}px,${y - 2}px)`; }, at);
      await p.evaluate((d) => window.frame(d), DT);
      await snap();
    }
  };
  const hold = async (ms) => {
    let left = Math.round(ms / DT);
    for (let live = true; live && left > 0; left--) {
      live = await p.evaluate((d) => window.frame(d), DT);
      await snap();
    }
    list[list.length - 1][1] += Math.max(0, left);
  };
  const press = async () => {
    await p.mouse.down();
    await hold(130);
    await p.mouse.up();
  };
  await move([off[0] - 1, off[1]], DT);
  await hold(500);
  await move(on, 700);
  await hold(1000);
  await press();
  await hold(900);
  await move(off, 500);
  await hold(1100);
  await move(on, 500);
  await hold(500);
  await press();
  await hold(600);
  await move(off, 500);
  await hold(1000);
  await b.close();
  fs.writeFileSync(`${work}/list.txt`, list.map(([f, k]) => `file '${f}'\nduration ${(k / 30).toFixed(5)}`).join("\n") + `\nfile '${list.at(-1)[0]}'\n`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${work}/list.txt`, "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-movflags", "+faststart", out]);
  console.log(idea, n, "frames");
})();
