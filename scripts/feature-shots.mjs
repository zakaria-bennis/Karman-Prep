import { writeFileSync as writeFileSync } from "node:fs";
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

const captured = [];
if (set === "studio")
  for (const size of ["desktop", "phone"])
    await run(`studio-${size}`, { size, film: true }, async (page, shot) => {
      page.on("request", (r) => {
        const h = r.headers();
        if (r.method() === "POST" && h["next-action"])
          captured.push({
            size,
            url: r.url(),
            action: h["next-action"],
            tree: h["next-router-state-tree"] ?? "",
            body: r.postData() ?? "",
          });
        if (h["next-action"])
          writeFileSync(OUT + "/actions.json", JSON.stringify(captured, null, 1));
      });
      await go(page, "/studio");
      await wait(10000);
      // open Pricing from the page list (behind the Pages button on a phone)
      if (size === "phone") await page.getByRole("button", { name: "Pages" }).click();
      await wait(800);
      await page
        .getByRole("button", { name: /Pricing/ })
        .first()
        .click();
      await wait(9000);
      await shot("1");
      if (size === "phone") {
        await page.getByRole("button", { name: "Screen size and View as" }).click();
        await wait(1200);
        await shot("more");
        await page.getByRole("button", { name: "Screen size and View as" }).click();
        await wait(600);
      }
      const frame = page.frameLocator("iframe").first();
      // the Pro price is on the Self-study side of Pricing
      await frame
        .getByText("Self-study", { exact: true })
        .first()
        .click({ force: true })
        .catch(() => {});
      await wait(1500);
      await page
        .getByRole("radio", { name: /^Comment/ })
        .first()
        .click();
      await wait(1200);
      // prices on Pricing read Practice first, then Pro
      await frame
        .getByText(/^\$\d+$/)
        .nth(1)
        .click({ force: true });
      await wait(1500);
      const note = page.getByRole("textbox", { name: "Note" });
      await note.pressSequentially("Make this price bigger.", { delay: 60 });
      await wait(800);
      await shot("note");
      await page.getByRole("button", { name: "Save note" }).click();
      await wait(2500);
      await shot("saved");
      await page
        .getByRole("radio", { name: /^Edit words/ })
        .first()
        .click();
      await wait(1200);
      await frame.locator("h1").first().click({ force: true });
      await wait(800);
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.type("Pick your plan", { delay: 70 });
      await wait(600);
      await page.keyboard.press("Enter");
      await wait(2500);
      await shot("words");
      // Send to Claude: it either sends or says plainly why not
      const send = page.getByRole("button", { name: /^Send \d+ to Claude/ });
      if (await send.count()) {
        await send.first().click();
        await wait(3000);
        await shot("sent");
        console.log(
          "SEND TOAST",
          await page.locator("[role=status], [role=alert]").allInnerTexts()
        );
      }
      if (size !== "desktop") return;
      // View as: each area's page opens as its sample account ("Match each page"), then yourself
      for (const [area, label] of [
        ["student", /^Library/],
        ["parent", /^Parent home/],
        ["tutor", /^Tutor home/],
        ["school", /^School home/],
      ]) {
        const row = page.getByRole("button", { name: label }).first();
        if (!(await row.count())) {
          console.log("VIEWAS no page row for", area);
          continue;
        }
        await row.click();
        await wait(9000);
        const as = await page
          .locator("select")
          .first()
          .evaluate((el) => el.options[el.selectedIndex]?.text, null, { timeout: 5000 })
          .catch(() => "(no View as box on this page)");
        console.log("VIEWAS", area, "->", as);
        await shot(`as-${area}`);
      }
      await page.locator("select").first().selectOption("self");
      await wait(5000);
      console.log(
        "VIEWAS back ->",
        await page
          .locator("select")
          .first()
          .evaluate((el) => el.options[el.selectedIndex]?.text)
      );
      await shot("as-self");
      writeFileSync(OUT + "/actions.json", JSON.stringify(captured, null, 1));
      console.log("CAPTURED", captured.length, "action calls");
    });
if (set === "studio-out")
  // a signed-in student or parent (whoever the server runs as) must be turned away from /studio
  await run(
    `studio-out-${process.env.DEV_IMPERSONATE_CLERK_ID}`,
    { size: "desktop" },
    async (page, shot) => {
      const res = await go(page, "/studio");
      await wait(4000);
      console.log(
        "ACCESS",
        process.env.DEV_IMPERSONATE_CLERK_ID,
        "status",
        res?.status(),
        "landed on",
        page.url()
      );
      await shot("1");
    }
  );
if (set === "worth")
  for (const [size, dark] of [
    ["desktop", false],
    ["desktop", true],
    ["phone", false],
  ])
    await run(`worth-${size}-${dark ? "dark" : "light"}`, { size, dark }, async (page, shot) => {
      // the seeded tutor David (dev_seed_tutor_david) opens his student Sofia's page (made-up answers)
      await go(page, "/tutor?page=students");
      await wait(8000);
      await page.getByText(/Sofia/).first().click();
      await wait(8000);
      const w = page.getByRole("heading", { name: "Worth a look" });
      await w.scrollIntoViewIfNeeded();
      await wait(1500);
      await page
        .locator("details summary")
        .first()
        .click()
        .catch(() => {});
      await wait(1200);
      await shot("");
    });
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
