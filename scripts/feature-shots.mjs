import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
const set = process.argv[2];
const OUT = "shots-out";
mkdirSync(OUT, { recursive: true });
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const B = "http://localhost:3000";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
if (!["mysat", "faq"].includes(set)) {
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
async function run(name, { size = "desktop", dark = false, film = false }, fn) {
  const ctx = await browser.newContext({
    viewport: SIZES[size],
    deviceScaleFactor: film ? 1 : size === "phone" ? 2 : 1,
    hasTouch: size === "phone",
    isMobile: size === "phone",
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

if (set.startsWith("words"))
  for (const [size, dark] of [
    ["desktop", false],
    ["phone", true],
    ["phone", false],
  ])
    for (const [name, rx] of [
      ["cards", /^Flashcards/],
      ["wordline", /^Word ?Line/i],
    ])
      await run(
        `${name}-${size}-${dark ? "dark" : "light"}`,
        { size, dark, film: true },
        async (page, shot) => {
          await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
            d.getByRole("button", { name: "Decline" }).click()
          );
          await page.addLocatorHandler(
            page.getByRole("dialog", { name: "Today's challenge question" }),
            (d) => d.getByRole("button", { name: "Later" }).click()
          );
          await go(page, `/dashboard/student?page=library&night=${dark ? 1 : 0}`);
          await page
            .locator("[data-ready]")
            .getByRole("button", { name: /^Reading/ })
            .first()
            .click();
          await wait(3000);
          await page
            .getByRole("button", { name: "Practice", exact: true })
            .click({ timeout: 15000 })
            .catch(() => {});
          await wait(5000);
          const b = page.getByRole("button", { name: rx }).first();
          await b.scrollIntoViewIfNeeded();
          await b.click();
          await wait(5000);
          await shot("1");
          if (name === "cards") {
            await page.keyboard.press("Space");
            await wait(2500);
            await shot("2");
            await page.keyboard.press("ArrowRight");
            await wait(2000);
            await shot("3");
          } else {
            for (const w of ["crate", "spoil"]) {
              await page.keyboard.type(w, { delay: 180 });
              await page.keyboard.press("Enter");
              await wait(3000);
            }
            await shot("2");
          }
        }
      );

if (set === "studio") {
  await run("studio", { film: true }, async (page, shot) => {
    await go(page, "/studio");
    await wait(15000);
    await shot("1");
    for (const [tag, rx] of [
      ["comment", /^Comment/],
      ["words", /^Edit words/],
    ]) {
      await page.getByRole("radio", { name: rx }).first().click();
      await wait(2000);
      const f = page.frameLocator("iframe").first().locator("h1").first();
      await f.click({ force: true });
      await wait(2500);
      await shot(tag);
      await page.keyboard.press("Escape");
      await wait(1000);
    }
    await page.getByRole("button", { name: "Next page" }).click();
    await wait(12000);
    await shot("next");
  });
}
if (set === "ask")
  for (const [size, dark] of [
    ["desktop", false],
    ["desktop", true],
    ["phone", false],
  ])
    await run(`ask-${size}-${dark ? "dark" : "light"}`, { size, dark }, async (page, shot) => {
      await go(page, "/");
      await wait(5000);
      const form = page
        .locator("form")
        .filter({ has: page.locator("input") })
        .last();
      await form.evaluate((n) => n.scrollIntoView({ block: "center", behavior: "instant" }));
      await wait(6000);
      await shot();
    });
if (set === "descent")
  for (const [size, dark] of [
    ["desktop", true],
    ["phone", false],
  ])
    await run(
      `descent-${size}-${dark ? "dark" : "light"}`,
      { size, dark, film: true },
      async (page, shot) => {
        await go(page, "/about?bg=descent");
        await wait(8000);
        await shot("1");
        const h = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        for (let i = 1; i <= 50; i++) {
          await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), (h * i) / 50);
          await wait(300);
        }
        await shot("2");
      }
    );
if (set === "portalbg")
  for (const o of ["a", "b", "c"])
    for (const dark of [false, true])
      await run(`portalbg-${o}-${dark ? "dark" : "light"}`, { dark }, async (page, shot) => {
        await go(page, `/dev/portal-backgrounds?o=${o}&mode=${dark ? "dark" : "light"}&panel=0`);
        await wait(8000);
        await shot();
      });
if (set === "welcome")
  for (const v of ["a", "b", "c"]) {
    await run(`welcome-${v}`, { film: true }, async (page, shot) => {
      await go(page, `/dev/welcome?v=${v}`);
      await wait(6000);
      await shot();
    });
    await run(`library-${v}`, {}, async (page, shot) => {
      await go(page, `/dev/portal?v=${v}`);
      await wait(5000);
      await shot();
    });
  }
if (set === "sounds")
  await run("sounds", {}, async (page, shot) => {
    await go(page, "/dev/sounds");
    await wait(5000);
    await shot();
  });
if (set === "mysat" || set === "faq") {
  const file = set === "mysat" ? "prototypes/my-sat-dates.html" : "prototypes/faq-ai.html";
  for (const o of ["A", "B", "C"])
    for (const size of ["desktop", "phone"])
      await run(`${set}-${o}-${size}`, { size }, async (page, shot) => {
        await page.goto(`${pathToFileURL(file).href}?o=${o}&w=${size}`);
        await wait(2500);
        await shot();
      });
}
await browser.close();
