// Presses every button, fold and in-app link inside <main> on each given screen, one at a time on a
// fresh load, and reports console errors and page errors. Buttons that change or send something are
// named and skipped. The dev server must be running, signed in as the right dev_seed_ account.
// Usage: node scripts/dev/consistency-clicks.mjs <path> [path ...]     Env: BASE, SIZE=phone|desktop
import { chromium } from "@playwright/test";

const paths = process.argv.slice(2);
const base = process.env.BASE ?? "http://localhost:3150";
const phone = process.env.SIZE === "phone";
const SKIP =
  /sign out|remove|delete|take off|unlink|pay|buy|checkout|refund|send|nudge|archive|end |cancel|stripe|manage|invite|save|give|approve|reject|hide|publish|copy/i;
const NOISE = /hydrat|Clerk|chunk|unexpected token/i;
const launch = () =>
  chromium.launch({
    executablePath:
      process.env.KP_CHROME ||
      "/Users/zakariabennis/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell",
  });
let browser = await launch();

async function open(path) {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message.slice(0, 200)));
  await page.goto(base + path, { waitUntil: "networkidle", timeout: 240000 });
  await page.waitForTimeout(1200);
  return { ctx, page, errors };
}

const SEL = "main button:not([disabled]), main summary, main a[href^='/']";
let bad = 0;
for (const path of paths) {
  let first;
  try {
    first = await open(path);
  } catch {
    browser = await launch();
    first = await open(path);
  }
  const names = await first.page.$$eval(SEL, (els) =>
    els.map((e) => (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40))
  );
  const onLoad = first.errors.filter((e) => !NOISE.test(e));
  await first.ctx.close();
  const out = [];
  for (let i = 0; i < names.length; i++) {
    if (SKIP.test(names[i])) {
      out.push(`skip "${names[i]}"`);
      continue;
    }
    try {
      const { ctx, page, errors } = await open(path);
      const el = (await page.$$(SEL))[i];
      if (!el) {
        out.push(`gone "${names[i]}"`);
        await ctx.close();
        continue;
      }
      await el.scrollIntoViewIfNeeded();
      await el.click({ timeout: 5000 });
      await page.waitForTimeout(1200);
      const errs = errors.filter((e) => !NOISE.test(e));
      const went = page.url().replace(base, "");
      const dialog = await page.$("[role=dialog], dialog[open]");
      if (errs.length) bad++;
      out.push(
        `${errs.length ? "ERROR" : "ok"} "${names[i]}"${went !== path ? ` -> ${went.slice(0, 60)}` : ""}${dialog ? " (sheet)" : ""}${errs.length ? " " + errs[0] : ""}`
      );
      await ctx.close();
    } catch (e) {
      out.push(`FAILED "${names[i]}" ${String(e.message).split("\n")[0].slice(0, 90)}`);
      bad++;
      await browser.close().catch(() => {});
      browser = await launch();
    }
  }
  console.log(
    `\n${path}: ${names.length} controls${onLoad.length ? `, on load: ${onLoad[0]}` : ""}`
  );
  for (const line of out) console.log("  " + line);
}
console.log(`\n${bad} problems`);
await browser.close();
