// Photographs the way to our cabin at exact moments, with or without the page's words.
//   npm run dev:next   (in another terminal), then:
//   node scripts/dev/village/shots.mjs <in|up> <outDir> <seconds,seconds...> [night|day] [wide|tall|WxH] [bare]
// Works without a graphics card, slowly. PW_CHROME: a Chrome to use in place of Playwright's own.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const [, , page = "in", out = ".", times = "9", mode = "night", shape = "wide", bare] =
  process.argv;
const base = process.env.BASE ?? "http://localhost:3000";
const [width, height] =
  { wide: [1440, 789], tall: [390, 760] }[shape] ?? shape.split("x").map(Number);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROME || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const tab = await browser.newPage({
  viewport: { width, height },
  colorScheme: mode === "day" ? "light" : "dark",
  hasTouch: width < 760,
});
tab.on(
  "console",
  (m) =>
    /error|warn/.test(m.type()) &&
    /THREE|shader|valley|village|WebGL: /i.test(m.text()) &&
    console.log(m.text().slice(0, 1800))
);
tab.on("pageerror", (e) => console.log(String(e).slice(0, 400)));
await tab.addInitScript(() => {
  sessionStorage.setItem("karman:valley-soft", "1");
  sessionStorage.setItem("karman:cabin-seen", "1");
});
await tab.goto(`${base}/auth/sign-${page}`, { waitUntil: "commit" });
await tab.waitForFunction(() => document.getElementById("ks")?.dataset.cabin, null, {
  timeout: 110_000,
});
console.log("cabin:", await tab.evaluate(() => document.getElementById("ks").dataset.cabin));
if (!bare)
  await tab.waitForSelector(".cl-card", { timeout: 30_000 }).catch(() => console.log("no form"));
const night = mode === "day" ? 0 : 1;
for (const t of times.split(",").map(Number)) {
  const shot = await tab.evaluate(
    ([t, night, area]) => {
      const c = document.querySelector("[data-backdrop] canvas");
      window.__visit(t, night, area);
      document
        .getElementById("ks")
        .toggleAttribute("data-inside", t > 3.75 && location.pathname.includes("sign-in"));
      return c.toDataURL("image/png");
    },
    [t, night, width * height * (bare ? 4 : 1)]
  );
  const file = `${out}/${page}-${shape}-${mode}-${String(t).padStart(4, "0")}.png`;
  if (bare) writeFileSync(file, Buffer.from(shot.split(",")[1], "base64"));
  else await tab.screenshot({ path: file });
}
await browser.close();
