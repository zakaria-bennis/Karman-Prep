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

// worker B, 2026-12-16: own billing page, the locked parent invite, several SAT dates
const calm = async (page) => {
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  await page.addLocatorHandler(
    page.getByRole("dialog", { name: "Today's challenge question" }),
    (d) => d.getByRole("button", { name: "Later" }).click()
  );
  // a new account's first visit asks for the SAT month: "Not sure yet" closes it
  await page.addLocatorHandler(page.getByRole("dialog", { name: /^Welcome/ }), (d) =>
    d.getByRole("radio", { name: /Not sure yet/ }).click()
  );
};
const settle = async (page) => {
  await wait(3000);
  const w = page.getByRole("dialog", { name: /^Welcome/ });
  if (await w.isVisible().catch(() => false)) {
    await w.getByRole("radio", { name: /Not sure yet/ }).click();
    await wait(2500);
  }
};
if (set === "billing")
  for (const [size, dark] of [
    ["desktop", false],
    ["phone", false],
    ["phone", true],
    ["desktop", true],
  ])
    await run(
      `billing-${size}-${dark ? "dark" : "light"}`,
      { size, dark, film: true },
      async (page, shot) => {
        await calm(page);
        await go(page, `/dashboard/student?page=settings&folder=plan&night=${dark ? 1 : 0}`);
        await page.getByText("Next payment").first().waitFor({ timeout: 90000 });
        await settle(page);
        await shot("1");
        await page.getByRole("button", { name: "Cancel", exact: true }).click();
        await wait(1800);
        await shot("2");
        await page.getByRole("radio", { name: "My SAT is done" }).click();
        await wait(1200);
        await page.getByRole("button", { name: "Cancel my plan" }).click();
        await page.getByText("Plan ends").first().waitFor({ timeout: 30000 });
        // at once, before any slide could finish: the page must already show (never blank)
        await shot("3a");
        await wait(2200);
        await shot("3");
        await page.getByRole("button", { name: "Keep my plan" }).click();
        await page.getByText(/^Kept\./).waitFor({ timeout: 30000 });
        await wait(2500);
        await shot("4");
      }
    );
if (set === "parentlock")
  for (const [size, dark] of [
    ["phone", false],
    ["desktop", false],
    ["phone", true],
  ])
    await run(
      `parentlock-${size}-${dark ? "dark" : "light"}`,
      { size, dark, film: true },
      async (page, shot) => {
        await calm(page);
        await go(page, `/dashboard/student?page=settings&folder=people&night=${dark ? 1 : 0}`);
        await page.getByText("Comes with Pro, Cohort and Private").waitFor({ timeout: 90000 });
        await settle(page);
        await shot("1");
        await page.getByRole("button", { name: "Upgrade", exact: true }).first().click();
        await wait(3000);
        await shot("2");
      }
    );
if (set === "satdates")
  for (const [size, dark] of [
    ["phone", false],
    ["phone", true],
    ["desktop", false],
  ])
    await run(
      `satdates-${size}-${dark ? "dark" : "light"}`,
      { size, dark, film: true },
      async (page, shot) => {
        await calm(page);
        await go(page, `/dashboard/student?page=settings&folder=sat&night=${dark ? 1 : 0}`);
        const boxes = page.getByRole("checkbox");
        await boxes.first().waitFor({ timeout: 90000 });
        await settle(page);
        await shot("1");
        // tick the first two dates not yet ticked, one after the other, then untick the first
        const ticked = [];
        for (let i = 0; i < (await boxes.count()) && ticked.length < 2; i++) {
          const b = boxes.nth(i);
          if ((await b.isChecked()) || (await b.isDisabled())) continue;
          await b.scrollIntoViewIfNeeded();
          await b.click();
          ticked.push(i);
          await wait(2200);
        }
        await shot("2");
        if (ticked.length) {
          await boxes.nth(ticked[0]).click();
          await wait(2200);
        }
        await shot("3");
      }
    );
await browser.close();
