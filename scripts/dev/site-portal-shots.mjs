// TEMP survey version (replaced before the final commit).
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const out = process.argv[2] ?? "tmp/site-portal-shots";
const base = process.argv[3] ?? "http://localhost:3000";
mkdirSync(out, { recursive: true });

const HIDE = `nextjs-portal{display:none!important}
[role="dialog"][aria-labelledby="replay-consent-title"]{display:none!important}`;

const SIZES = {
  desk: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  mid: { viewport: { width: 820, height: 620 }, deviceScaleFactor: 1 },
  phone: {
    viewport: { width: 440, height: 956 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  },
};
const PORTAL = [
  [
    "parent",
    "dev_seed_parent_maya",
    ["home", "progress", "guarantee", "chat", "schedule", "day"].map((p) => [
      p,
      `/dashboard/parent?page=${p}`,
    ]),
  ],
  [
    "school",
    "dev_seed_teacher",
    [
      ["today", "/school"],
      ["overview", "/school/overview"],
      ["classes", "/school/classes"],
      ["homework", "/school/homework"],
      ["teachers", "/school/teachers"],
      ["billing", "/school/billing"],
    ],
  ],
  [
    "affiliate",
    "dev_seed_affiliate_tutor",
    [
      ["students", "/tutor?page=students"],
      ["code", "/tutor?page=code"],
      ["student", "/tutor?student=dev_seed_affiliate_student_1"],
      ["account", "/tutor?page=account"],
    ],
  ],
  [
    "tutor",
    "dev_seed_tutor_david",
    [
      ["today", "/tutor?page=today"],
      ["students", "/tutor?page=students"],
      ["student", "/tutor?student=dev_seed_student_private"],
    ],
  ],
];
const browser = await chromium.launch();
const log = [];
async function shot(ctx, name, path, { full = true, wait = 5000 } = {}) {
  const page = await ctx.newPage();
  page.on("pageerror", (e) => log.push(`${name}: PAGEERROR ${e.message.slice(0, 200)}`));
  page.on(
    "response",
    (r) => r.status() >= 400 && log.push(`${name}: ${r.status()} ${r.url().slice(0, 160)}`)
  );
  try {
    await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 240000 });
    await page.addStyleTag({ content: HIDE });
    await page.waitForTimeout(wait);
    log.push(`${name}: at ${page.url()}`);
    writeFileSync(`${out}/${name}.txt`, await page.evaluate(() => document.body.innerText));
    await page.screenshot({
      path: `${out}/${name}.jpg`,
      fullPage: full,
      type: "jpeg",
      quality: 72,
    });
  } catch (e) {
    log.push(`${name}: FAILED ${String(e).slice(0, 300)}`);
  }
  return page;
}
for (const [who, clerk, pages] of PORTAL) {
  for (const [size, opts] of Object.entries(SIZES)) {
    for (const mode of size === "desk" ? ["light", "dark"] : ["light"]) {
      const ctx = await browser.newContext({ ...opts, colorScheme: mode });
      await ctx.addCookies([{ name: "kp-dev-as", value: clerk, url: base }]);
      await ctx.addInitScript((m) => {
        localStorage.setItem("karman-portal-mode", m);
        localStorage.setItem("karman-site-theme", m);
      }, mode);
      for (const [n, path] of pages) {
        const p = await shot(ctx, `${who}-${n}-${size}-${mode}`, path);
        await p.close();
      }
      await ctx.close();
    }
  }
}
// the marketing pages' drawn decks, as they are now ("before")
const SITE = [
  ["program", "/program", "#seat", 5, "key"],
  ["schools", "/schools", "#view", 5, "dot"],
  ["tutors", "/for-tutors", "#dash", 4, "dot"],
];
for (const mode of ["light", "dark"]) {
  const ctx = await browser.newContext({
    ...SIZES.desk,
    colorScheme: mode,
    reducedMotion: "reduce",
  });
  await ctx.addInitScript((m) => localStorage.setItem("karman-site-theme", m), mode);
  for (const [name, path, sel, n, how] of SITE) {
    const page = await ctx.newPage();
    try {
      await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 240000 });
      await page.addStyleTag({ content: HIDE });
      await page.waitForTimeout(3000);
      await page.locator(sel).scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500);
      for (let i = 0; i < n; i++) {
        if (i > 0) {
          if (how === "key") {
            await page.locator(`${sel} .pd-stack`).focus();
            await page.keyboard.press("ArrowRight");
          } else await page.locator(`${sel} .pd-dots button`).nth(i).click();
          await page.waitForTimeout(1200);
        }
        await page.locator(sel).screenshot({ path: `${out}/site-${name}-${i}-${mode}.png` });
      }
    } catch (e) {
      log.push(`site-${name}-${mode}: FAILED ${String(e).slice(0, 300)}`);
    }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/log.txt`, log.join("\n"));
console.log(log.join("\n"));
