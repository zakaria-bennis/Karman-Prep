// Screenshots of the school portal's screens on a phone and a desktop, dark and light, with every
// console error and failed request listed. The dev server must be running, signed in as a school
// member (DEV_IMPERSONATE_CLERK_ID in .env.local).
// Usage: node scripts/dev/school-portal-shots.mjs <outDir> [baseUrl] [path ...]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "prototypes/shots/school-2026-11-30";
const base = process.argv[3] ?? "http://localhost:3110";
const paths = process.argv.slice(4).length ? process.argv.slice(4) : ["/school"];
const only = process.env.ONLY; // "phone" | "desktop"
const modes = (process.env.MODES ?? "dark,light").split(",");
mkdirSync(out, { recursive: true });
const SIZES = {
  phone: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const browser = await chromium.launch(process.env.PW_BUNDLED ? {} : { channel: "chrome" });
const problems = [];
for (const [size, opts] of Object.entries(SIZES)) {
  if (only && only !== size) continue;
  for (const mode of modes) {
    const ctx = await browser.newContext({ ...opts, colorScheme: mode, reducedMotion: "reduce" });
    await ctx.addInitScript((m) => localStorage.setItem("karman-site-theme", m), mode);
    for (const path of paths) {
      const page = await ctx.newPage();
      page.on(
        "console",
        (m) =>
          m.type() === "error" &&
          problems.push(`${size} ${mode} ${path}: ${m.text().slice(0, 300)}`)
      );
      page.on("pageerror", (e) =>
        problems.push(`${size} ${mode} ${path}: PAGEERROR ${e.message.slice(0, 300)}`)
      );
      page.on(
        "response",
        (r) =>
          r.status() >= 400 && problems.push(`${size} ${mode} ${path}: ${r.status()} ${r.url()}`)
      );
      await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 180000 });
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await page.waitForTimeout(Number(process.env.WAIT ?? 2500));
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      if (wide) problems.push(`${size} ${mode} ${path}: SIDEWAYS SCROLL`);
      const name = path.replace(/^\/school\/?/, "").replace(/[/?=&]+/g, "-") || "today";
      await page.screenshot({ path: `${out}/${name}-${size}-${mode}.png`, fullPage: true });
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();
console.log(problems.length ? problems.join("\n") : "no problems");
