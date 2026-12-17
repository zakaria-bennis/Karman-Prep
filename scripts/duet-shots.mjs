import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
const set = process.argv[2];
const OUT = "duet-out";
mkdirSync(OUT, { recursive: true });
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const B = "http://localhost:3000";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
if (set !== "logos") {
  for (let i = 0; i < 90; i++) {
    const ok = await fetch(B + (set === "words" ? "/dev/shell" : "/faq")).then(
      (r) => r.status < 500,
      () => false
    );
    if (ok) break;
    await wait(2000);
  }
}
async function open(size, dark, film) {
  const ctx = await browser.newContext({
    viewport: SIZES[size],
    deviceScaleFactor: film ? 1 : size === "phone" ? 3 : 1,
    hasTouch: size === "phone",
    isMobile: size === "phone",
    colorScheme: dark ? "dark" : "light",
    extraHTTPHeaders: { "cf-ipcountry": "US" },
    recordVideo: film ? { dir: OUT + "/film", size: SIZES[size] } : undefined,
  });
  await ctx.addInitScript((d) => {
    for (const k of ["theme", "karman-theme"]) localStorage.setItem(k, d ? "dark" : "light");
  }, dark);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message.slice(0, 300)));
  return { ctx, page };
}
async function step(name, fn) {
  try {
    await fn();
    console.log("ok", name);
  } catch (e) {
    console.log("MISSED", name, String(e).split("\n")[0]);
  }
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, timeout: 90000 });
const runs = [];
for (const size of ["desktop", "phone"])
  for (const dark of [false, true]) runs.push([size, dark, `${size}-${dark ? "dark" : "light"}`]);

if (set === "home" || set === "home-now") {
  for (const [size, dark, tag] of runs) {
    await step(`film ${tag}`, async () => {
      const { ctx, page } = await open(size, dark, true);
      await page.goto(B + "/", { waitUntil: "commit" });
      await wait(9000);
      const h = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      for (let i = 1; i <= 60; i++) {
        await page.evaluate((y) => scrollTo(0, y), (h * i) / 60);
        await wait(250);
      }
      const v = page.video();
      await ctx.close();
      await v.saveAs(`${OUT}/film-${tag}.webm`);
    });
    await step(`stills ${tag}`, async () => {
      const { ctx, page } = await open(size, dark, false);
      await page.goto(B + "/", { waitUntil: "commit" });
      await wait(2500);
      await shot(page, `intro-${tag}`);
      await wait(11000);
      for (const f of [0, 0.3, 0.6, 0.95]) {
        await page.evaluate(
          (k) => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * k),
          f
        );
        await wait(4000);
        await shot(page, `${tag}-${Math.round(f * 100)}`);
      }
      await ctx.close();
    });
  }
}
if (set === "decks" || set === "map") {
  const stops =
    set === "map"
      ? [["/schools", "#partners"]]
      : [
          ["/program", ".pd"],
          ["/schools", ".pd"],
          ["/for-tutors", ".pd"],
        ];
  for (const [size, dark, tag] of runs)
    for (const [path, sel] of stops)
      await step(`${path} ${tag}`, async () => {
        const { ctx, page } = await open(size, dark, false);
        await page.goto(B + path, { waitUntil: "load" });
        const el = page.locator(sel).first();
        await el.scrollIntoViewIfNeeded();
        await el.evaluate((n) =>
          n.scrollIntoView({ block: n.offsetHeight > innerHeight ? "start" : "center" })
        );
        await wait(3500);
        await shot(page, `${path.slice(1)}-${tag}`);
        await ctx.close();
      });
  if (set === "map")
    for (const [size, dark, tag] of [runs[0], runs[3]])
      await step(`film ${tag}`, async () => {
        const { ctx, page } = await open(size, dark, true);
        await page.goto(B + "/schools", { waitUntil: "load" });
        await page
          .locator("#partners .pm-card")
          .evaluate((n) => n.scrollIntoView({ block: "center" }));
        await wait(7000);
        await page.locator(".pm-states .pm-row").first().click();
        await wait(3500);
        await page.locator(".pm-list .pm-row").nth(1).click();
        await wait(3000);
        await page.locator(".pm-back").click();
        await wait(3000);
        const v = page.video();
        await ctx.close();
        await v.saveAs(`${OUT}/film-${tag}.webm`);
      });
}
if (set.startsWith("signin")) {
  for (const [size, dark, tag] of runs)
    await step(`film ${tag}`, async () => {
      const { ctx, page } = await open(size, dark, true);
      await page.goto(B + "/about", { waitUntil: "load" });
      await wait(2500);
      await page.evaluate(() => {
        window.name = String(Date.now());
      });
      await page.goto(B + "/auth/sign-in", { waitUntil: "commit" });
      await wait(6000);
      await shot(page, `signin-${tag}`);
      const v = page.video();
      await ctx.close();
      await v.saveAs(`${OUT}/film-${tag}.webm`);
    });
}
if (set === "words") {
  for (const [size, dark, tag] of runs)
    for (const name of ["Flashcards", "Wordline"])
      await step(`${name} ${tag}`, async () => {
        const { ctx, page } = await open(size, dark, false);
        try {
          await page.goto(`${B}/dev/shell?demo=0&page=library&night=${dark ? 1 : 0}`, {
            waitUntil: "load",
            timeout: 120000,
          });
          await wait(6000);
          await page
            .getByRole("button", { name: /Reading and Writing/i })
            .first()
            .click({ timeout: 15000 });
          await wait(3000);
          await page
            .getByRole("button", { name: name === "Wordline" ? /Word ?line/i : /Flashcards/i })
            .first()
            .click({ timeout: 15000 });
          await wait(5000);
          if (name === "Wordline") {
            await page.keyboard.type("crate");
            await page.keyboard.press("Enter");
            await wait(2500);
          }
        } finally {
          await shot(page, `${name.toLowerCase()}-${tag}`);
          await ctx.close();
        }
      });
}
if (set === "logos")
  await step("logos", async () => {
    const { ctx, page } = await open("desktop", false, false);
    await page.goto(pathToFileURL("prototypes/logo-directions-2026-12-10.html").href);
    await wait(3000);
    await page.screenshot({ path: `${OUT}/logos-full.png`, fullPage: true });
    const n = await page.locator("section").count();
    for (let i = 0; i < n; i++)
      await page
        .locator("section")
        .nth(i)
        .screenshot({ path: `${OUT}/logos-${i}.png` });
    await ctx.close();
  });
await browser.close();
