// Screenshots of any portal screen on phone and desktop, dark and light, with console errors,
// sideways scroll and the count of glass panels on each screen. The dev server must be running and
// signed in as the right dev_seed_ account (DEV_IMPERSONATE_CLERK_ID in .env.local).
// Usage: node scripts/dev/consistency-shots.mjs <outDir> <prefix> <path> [path ...]
// Env: BASE (default http://localhost:3150), ONLY=phone|desktop, MODES=dark,light
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const [out, prefix, ...paths] = process.argv.slice(2);
const base = process.env.BASE ?? "http://localhost:3150";
const only = process.env.ONLY;
const modes = (process.env.MODES ?? "dark,light").split(",");
mkdirSync(out, { recursive: true });
const SIZES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  phone: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
};
const launch = () =>
  chromium.launch({
    executablePath:
      process.env.KP_CHROME ||
      "/Users/zakariabennis/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell",
  });
const problems = [];

/** One screen: open it, stretch the window to the page so the fixed landscape fills the picture, shoot. */
async function shoot(page, size, opts, mode, path) {
  const at = `${size} ${mode} ${path}`;
  page.on(
    "console",
    (m) => m.type() === "error" && problems.push(`${at}: ${m.text().slice(0, 240)}`)
  );
  page.on("pageerror", (e) => problems.push(`${at}: PAGEERROR ${e.message.slice(0, 240)}`));
  const res = await page.goto(base + path, { waitUntil: "networkidle", timeout: 240000 });
  await page.waitForTimeout(1500);
  const name = `${prefix}${path.replace(/[/?=&#]+/g, "_")}-${size}-${mode}.png`;
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: opts.viewport.width, height: Math.min(tall, 4200) });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${name}` });
  const facts = await page.evaluate(() => ({
    sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
    buttons: document.querySelectorAll("main button, main a[href]").length,
    words: (document.querySelector("main")?.innerText ?? "").split(/\s+/).filter(Boolean).length,
  }));
  const went = page.url().replace(base, "");
  console.log(
    at,
    res?.status(),
    `tall ${tall}`,
    `words ${facts.words}`,
    `controls ${facts.buttons}`,
    facts.sideways ? "SIDEWAYS-SCROLL" : "",
    went !== path ? `-> ${went}` : ""
  );
}

let browser = await launch();
for (const [size, opts] of Object.entries(SIZES)) {
  if (only && only !== size) continue;
  for (const mode of modes) {
    for (const path of paths) {
      // a fresh window for every screen, and a fresh browser when one dies: a long run on a busy
      // machine loses the headless browser now and then
      for (let tries = 0; tries < 3; tries++) {
        try {
          const ctx = await browser.newContext({
            ...opts,
            colorScheme: mode,
            reducedMotion: "reduce",
          });
          await ctx.addInitScript((m) => {
            try {
              for (const key of [
                "kp-school-theme",
                "kp-parent-theme",
                "kp-tutor-look",
                "karman-admin-mode",
              ])
                localStorage.setItem(key, m);
            } catch {}
          }, mode);
          await shoot(await ctx.newPage(), size, opts, mode, path);
          await ctx.close();
          break;
        } catch (e) {
          console.log(`${size} ${mode} ${path} RETRY ${String(e.message).slice(0, 80)}`);
          await browser.close().catch(() => {});
          browser = await launch();
        }
      }
    }
  }
}
console.log("problems:", JSON.stringify([...new Set(problems)], null, 1));
await browser.close();
