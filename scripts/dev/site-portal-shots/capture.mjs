// Captures the real portal screens that the marketing site's decks show (ShotDeck.tsx), from the app itself,
// signed in as the made-up demo accounts of scripts/overnight/seed-personas.mjs. Never a real student.
//
//   node scripts/dev/site-portal-shots/capture.mjs portal [baseUrl]
//     writes public/site/portal/<deck>-<shot>-<light|dark>.webp, 1920x1120 (a 960x560 window at 2x)
//   node scripts/dev/site-portal-shots/capture.mjs site <outDir> [baseUrl]
//     writes a picture of each deck on the site, every card, light and dark, for before and after sheets
//
// It needs the dev server with DEV_IMPERSONATE_CLERK_ID set (any value turns on the demo sign-in cookie)
// and a local database seeded with the demo accounts: seed-personas.mjs, then supabase/seeds/overnight/*.sql,
// then week.sql beside this file. A database without the question bank (CI's) needs questions.sql first,
// or every demo student shows no practice. Each deck's screens are listed in its section file
// (PARENT_SHOTS in ProgramSections.tsx, SHOTS in SchoolsSections.tsx and TutorsSections.tsx); this
// file's SHOTS must name the same ones.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const [mode = "portal", a, b] = process.argv.slice(2);
if (process.env.SHOT_TEXT) mkdirSync(process.env.SHOT_TEXT, { recursive: true });
const base = (mode === "site" ? b : a) ?? "http://localhost:3000";
const log = [];

/* the dev tools' bubble and the consent card are not part of the product's screens */
const HIDE = `nextjs-portal{display:none!important}
[role="dialog"][aria-labelledby="replay-consent-title"]{display:none!important}`;

/** deck -> [demo account, [shot, path, optional tab to press first]] */
const SHOTS = {
  parent: [
    "dev_seed_parent_maya",
    [
      ["home", "/dashboard/parent"],
      ["progress", "/dashboard/parent?page=progress"],
      ["day", "/dashboard/parent?page=day"],
      ["chat", "/dashboard/parent?page=chat"],
      ["schedule", "/dashboard/parent?page=schedule"],
    ],
  ],
  school: [
    "dev_seed_teacher",
    [
      ["today", "/school"],
      ["classes", "/school/classes"],
      ["overview", "/school/overview"],
      ["homework", "/school/homework"],
      ["teachers", "/school/teachers"],
    ],
  ],
  tutor: [
    "dev_seed_affiliate_tutor",
    [
      ["code", "/tutor?page=code"],
      ["students", "/tutor?page=students"],
      ["plan", "/tutor?student=dev_seed_affiliate_student_1"],
      ["skills", "/tutor?student=dev_seed_affiliate_student_1", "Skills"],
    ],
  ],
};

// The landscape drawn in software where there is no graphics chip (a runner). Reduced motion, below, holds it
// still: one picture, at full day or full night, instead of a new place and light in every shot.
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

async function portal() {
  const dir = "public/site/portal";
  mkdirSync(dir, { recursive: true });
  for (const [deck, [clerk, shots]] of Object.entries(SHOTS)) {
    for (const scheme of ["light", "dark"]) {
      const ctx = await browser.newContext({
        viewport: { width: 960, height: 560 },
        deviceScaleFactor: 2,
        colorScheme: scheme,
        reducedMotion: "reduce",
      });
      await ctx.addCookies([{ name: "kp-dev-as", value: clerk, url: base }]);
      await ctx.addInitScript((m) => localStorage.setItem("karman-portal-mode", m), scheme);
      for (const [shot, path, tab] of shots) {
        const name = `${deck}-${shot}-${scheme}`;
        const page = await ctx.newPage();
        page.on("pageerror", (e) => log.push(`${name}: PAGEERROR ${e.message.slice(0, 200)}`));
        try {
          await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 240000 });
          await page.addStyleTag({ content: HIDE });
          // a view inside the page: the tutor's student page picks Plan, Skills or Statuses by a radio group
          if (tab) await page.getByRole("radio", { name: tab, exact: true }).click();
          await page.waitForTimeout(9000);
          log.push(`${name}: at ${page.url()}`);
          if (process.env.SHOT_TEXT)
            writeFileSync(
              `${process.env.SHOT_TEXT}/${name}.txt`,
              await page.evaluate(() => document.body.innerText)
            );
          const png = await page.screenshot({ timeout: 120000 });
          await sharp(png).webp({ quality: 82 }).toFile(`${dir}/${name}.webp`);
        } catch (e) {
          log.push(`${name}: FAILED ${String(e).slice(0, 300)}`);
        }
        await page.close();
      }
      await ctx.close();
    }
  }
}

/** page, the deck's section, how many cards, and how to turn it: a key (no dots) or its dots */
const SITE = [
  ["program", "/program", "#seat", 5, "key"],
  ["schools", "/schools", "#view", 5, "dot"],
  ["tutors", "/for-tutors", "#dash", 4, "dot"],
];

async function site(out) {
  mkdirSync(out, { recursive: true });
  for (const scheme of ["light", "dark"]) {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      colorScheme: scheme,
      reducedMotion: "reduce",
    });
    await ctx.addInitScript((m) => localStorage.setItem("karman-site-theme", m), scheme);
    for (const [name, path, sel, n, how] of SITE) {
      const page = await ctx.newPage();
      try {
        await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 240000 });
        await page.addStyleTag({ content: HIDE });
        await page.locator(sel).scrollIntoViewIfNeeded();
        await page.waitForTimeout(2500);
        for (let i = 0; i < n; i++) {
          if (i > 0) {
            if (how === "key") {
              await page.locator(`${sel} .pd-stack`).focus();
              await page.keyboard.press("ArrowRight");
            } else await page.locator(`${sel} .pd-dots button`).nth(i).click();
            await page.waitForTimeout(1500);
          }
          await page.locator(sel).screenshot({ path: `${out}/site-${name}-${i}-${scheme}.png` });
        }
      } catch (e) {
        log.push(`site-${name}-${scheme}: FAILED ${String(e).slice(0, 300)}`);
      }
      await page.close();
    }
    await ctx.close();
  }
}

if (mode === "site") await site(a ?? "tmp/site-decks");
else await portal();
await browser.close();
console.log(log.join("\n"));
