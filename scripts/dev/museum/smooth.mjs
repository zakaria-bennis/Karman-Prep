// How smoothly the museum moves, and how soon it stands, on a computer with a real graphics card:
//
//   node scripts/dev/museum/smooth.mjs https://karmanprep.com http://127.0.0.1:3400
//
// Opens each address in a Chrome window (dark, a laptop's size, then a phone's), walks through every exhibit and back
// with the arrow keys, and prints the gaps between two pictures on the screen. Keep the window in front and touch
// nothing. Each address is walked three times, turn about, and the middle one counts.
import { chromium } from "playwright";

const sites = process.argv.slice(2).filter((a) => a.startsWith("http"));
if (!sites.length) throw new Error("give one or two addresses");
/** For trying the script where there is no graphics card: its numbers then mean nothing. */
const TRY = process.argv.includes("--try");
const TURNS = TRY ? 1 : 3;
const SIZES = {
  laptop: { viewport: { width: 1440, height: 820 }, deviceScaleFactor: 2 },
  phone: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  },
};
const browser = await chromium.launch(
  TRY
    ? {
        executablePath: "/opt/pw-browsers/chromium",
        args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
      }
    : { channel: "chrome", headless: false }
);

async function walk(site, size) {
  const context = await browser.newContext({ ...SIZES[size], colorScheme: "dark" });
  const page = await context.newPage();
  await page.addInitScript((pretend) => {
    if (pretend) {
      const real = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function (n) {
        return n === 37446 ? "a card" : real.call(this, n);
      };
    }
    window.stood = 0;
    const look = setInterval(() => {
      if (document.getElementById("ks")?.dataset.gallery !== "ready") return;
      window.stood = performance.now();
      clearInterval(look);
    }, 10);
  }, TRY);
  await page.goto(`${site}/research`);
  await page.waitForFunction(() => window.stood, null, { timeout: 40_000 });
  const stood = await page.evaluate(() => window.stood);
  await page.waitForTimeout(3000); // the first exhibits come in
  await page.evaluate(() => {
    window.gaps = [];
    let last = performance.now();
    const next = (now) => {
      window.gaps.push(now - last);
      last = now;
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  });
  const steps = TRY ? 1 : 7;
  for (const key of ["ArrowDown", "ArrowUp"])
    for (let i = 0; i < steps; i++) {
      await page.keyboard.press(key);
      await page.waitForTimeout(1800);
    }
  const gaps = (await page.evaluate(() => window.gaps)).slice(2).sort((a, b) => a - b);
  await context.close();
  return {
    stood,
    fps: 1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length),
    slow: gaps[Math.floor(gaps.length * 0.99)],
    worst: gaps.at(-1),
    held: gaps.filter((g) => g > 34).length,
  };
}

const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
for (const size of Object.keys(SIZES)) {
  const runs = new Map(sites.map((site) => [site, []]));
  for (let turn = 0; turn < TURNS; turn++)
    for (const site of turn % 2 ? [...sites].reverse() : sites)
      runs.get(site).push(await walk(site, size));
  for (const [site, list] of runs) {
    const of = (what) => middle(list.map((run) => run[what]));
    console.log(
      `${size.padEnd(7)}${site.padEnd(28)} hall stands ${(of("stood") / 1000).toFixed(1)} s | ` +
        `${of("fps").toFixed(0)} pictures a second | 99 in 100 within ${of("slow").toFixed(0)} ms | ` +
        `longest ${of("worst").toFixed(0)} ms | held up ${of("held")} times`
    );
  }
}
await browser.close();
