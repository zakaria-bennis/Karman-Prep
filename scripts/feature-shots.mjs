import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const set = process.argv[2];
const OUT = "shots-out";
mkdirSync(OUT, { recursive: true });
const SIZES = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
  se: { width: 375, height: 667 },
  small: { width: 360, height: 740 },
};
const PHONE = (s) => s !== "desktop";
const B = "http://localhost:3000";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
{
  for (let i = 0; i < 90; i++) {
    if (
      await fetch(B + "/faq").then(
        (r) => r.status < 500,
        () => false
      )
    )
      break;
    await wait(2000);
  }
}
async function run(name, { size = "desktop", dark = false, film = false, reduced = false }, fn) {
  const ctx = await browser.newContext({
    viewport: SIZES[size],
    deviceScaleFactor: film ? 1 : PHONE(size) ? 2 : 1,
    hasTouch: PHONE(size),
    isMobile: PHONE(size),
    reducedMotion: reduced ? "reduce" : "no-preference",
    colorScheme: dark ? "dark" : "light",
    extraHTTPHeaders: { "cf-ipcountry": "US" },
    recordVideo: film ? { dir: OUT + "/raw", size: SIZES[size] } : undefined,
  });
  await ctx.addInitScript((d) => {
    try {
      for (const k of ["theme", "karman-theme"]) localStorage.setItem(k, d ? "dark" : "light");
    } catch {}
    addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "nextjs-portal{display:none!important}";
      document.head.append(s);
    });
  }, dark);
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  page.on("pageerror", (e) => console.log("PAGE ERROR", name, e.message.slice(0, 200)));
  const shot = (tag) =>
    page.screenshot({ path: `${OUT}/${name}${tag ? "-" + tag : ""}.png`, timeout: 90000 });
  try {
    await fn(page, shot);
    console.log("ok", name);
  } catch (e) {
    console.log("MISSED", name, String(e).split("\n").slice(0, 3).join(" | "));
    await shot("missed").catch(() => {});
  }
  const v = page.video();
  await ctx.close();
  if (film && v) await v.saveAs(`${OUT}/${name}.webm`);
}
const go = (page, path) => page.goto(B + path, { waitUntil: "load", timeout: 180000 });

const PORTAL = "/dashboard/student";
const calm = async (page) => {
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  await page.addLocatorHandler(
    page.getByRole("dialog", { name: "Today's challenge question" }),
    (d) => d.getByRole("button", { name: "Later" }).click()
  );
};

/* What is on screen, every 100 ms: the words a person can read (not the menu bar), so a stretch with
   none is the bare landscape. */
const SAMPLER = () => {
  const vis = () => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = n.data.trim();
      if (t.length < 3) continue;
      const el = n.parentElement;
      if (!el || el.closest('nav[aria-label="Portal"],script,style,noscript')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
      if (r.right < 0 || r.left > innerWidth) continue;
      let o = 1;
      for (let e = el; e && o > 0.05; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.visibility === "hidden" || cs.display === "none") o = 0;
        else o *= +cs.opacity;
      }
      if (o > 0.5) out.push(t.slice(0, 28));
    }
    return out;
  };
  window.__s = [];
  window.__mark = (m) => window.__s.push({ t: performance.now(), mark: m });
  const tick = () => {
    const v = vis();
    window.__s.push({ t: performance.now(), n: v.length, first: v.slice(0, 3) });
    window.__tick = setTimeout(tick, 100);
  };
  tick();
};
function gapOf(samples, mark) {
  const i = samples.findIndex((s) => s.mark === mark);
  const t0 = samples[i].t;
  const after = samples.slice(i + 1).filter((s) => !s.mark);
  let run = 0;
  let longest = 0;
  let prev = t0;
  for (const s of after) {
    if (s.n === 0) run += s.t - prev;
    else run = 0;
    longest = Math.max(longest, run);
    prev = s.t;
  }
  const firstBare = after.find((s) => s.n === 0);
  return {
    longestBareMs: Math.round(longest),
    firstBareAtMs: firstBare ? Math.round(firstBare.t - t0) : null,
  };
}

if (set === "gap") {
  // warm the dev server: the first visit compiles each page and is not what a student sees
  await run("gap-warm", { size: "phone" }, async (page) => {
    await calm(page);
    await go(page, `${PORTAL}?page=progress`);
    await wait(8000);
    await page.locator('nav[aria-label="Portal"] button[aria-label="Library"]:visible').click();
    await page.locator("[data-ready] button").first().waitFor({ timeout: 90000 });
    await wait(3000);
    await page
      .locator("[data-ready]")
      .getByRole("button", { name: /^Reading/ })
      .first()
      .click();
    await wait(10000);
  });
  const results = [];
  for (const i of [1, 2, 3])
    await run(`gap-run${i}`, { size: "phone", film: true }, async (page, shot) => {
      await calm(page);
      await go(page, `${PORTAL}?page=progress`);
      await wait(9000);
      await page.evaluate(SAMPLER);
      await wait(600);
      await page.evaluate(() => window.__mark("library"));
      const t0 = Date.now();
      await page.locator('nav[aria-label="Portal"] button[aria-label="Library"]:visible').click();
      await page.locator("[data-ready] h1").waitFor({ timeout: 30000 });
      const libReady = Date.now() - t0;
      await wait(3500);
      await page.evaluate(() => window.__mark("reading"));
      const t1 = Date.now();
      await page
        .locator("[data-ready]")
        .getByRole("button", { name: /^Reading/ })
        .first()
        .click();
      const rwSwap = await page
        .locator("[data-ready] h1")
        .waitFor({ state: "detached", timeout: 30000 })
        .then(
          () => Date.now() - t1,
          () => -1
        );
      await wait(4000);
      await shot("end");
      const s = await page.evaluate(() => window.__s);
      const r = {
        run: i,
        libraryReadyMs: libReady,
        library: gapOf(
          s.slice(
            0,
            s.findIndex((x) => x.mark === "reading")
          ),
          "library"
        ),
        readingSkyGoneMs: rwSwap,
        reading: gapOf(s, "reading"),
      };
      results.push(r);
      console.log("GAP", JSON.stringify(r));
      writeFileSync(`${OUT}/gap-run${i}.json`, JSON.stringify({ r, s }, null, 1));
    });
  writeFileSync(`${OUT}/gap.json`, JSON.stringify(results, null, 1));
}

if (set.startsWith("notice"))
  for (const [size, dark] of [
    ["phone", false],
    ["phone", true],
    ["desktop", false],
    ["desktop", true],
  ])
    await run(`${set}-${size}-${dark ? "dark" : "light"}`, { size, dark }, async (page, shot) => {
      await calm(page);
      await go(page, `${PORTAL}?page=account&folder=plan&said=cohort-ended&night=${dark ? 1 : 0}`);
      const say = page.getByText(/This cohort has ended/).first();
      await say.waitFor({ timeout: 60000 });
      await say.scrollIntoViewIfNeeded();
      await wait(6000);
      await shot();
    });

await browser.close();
