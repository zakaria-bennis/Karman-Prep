// Worker H's pictures and films (claude/shots-h): the silent home intro, the valley on every page, and the
// question bar. Never merged. Every account and question here is invented.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const set = process.argv[2];
const OUT = "shots-out";
mkdirSync(OUT, { recursive: true });
const SIZES = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
  phone360: { width: 360, height: 780 },
  phone430: { width: 430, height: 932 },
};
const B = "http://localhost:3000";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
for (let i = 0; i < 90; i++) {
  if (await fetch(B + "/faq").then((r) => r.status < 500, () => false)) break;
  await wait(2000);
}
const log = [];
const say = (s) => {
  console.log(s);
  log.push(s);
};
async function run(name, { size = "desktop", dark = false, film = false, seen = true, route }, fn) {
  const ctx = await browser.newContext({
    viewport: SIZES[size],
    deviceScaleFactor: film ? 1 : size.startsWith("phone") ? 2 : 1,
    hasTouch: size.startsWith("phone"),
    isMobile: size.startsWith("phone"),
    colorScheme: dark ? "dark" : "light",
    extraHTTPHeaders: { "cf-ipcountry": "US" },
    recordVideo: film ? { dir: OUT + "/raw", size: SIZES[size] } : undefined,
  });
  if (route) await ctx.route(...route);
  await ctx.addInitScript(
    ([d, seen]) => {
      try {
        for (const k of ["theme", "karman-theme", "karman-site-theme"])
          localStorage.setItem(k, d ? "dark" : "light");
        if (seen) sessionStorage.setItem("karman:intro-seen", "1");
      } catch {}
      addEventListener("DOMContentLoaded", () => {
        const s = document.createElement("style");
        s.textContent =
          'nextjs-portal,[role="dialog"][aria-labelledby="replay-consent-title"]{display:none!important}';
        document.head.append(s);
      });
    },
    [dark, seen]
  );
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
/* compile a page before any film, so a film never waits on the dev server */
async function warm(paths) {
  for (const p of paths) {
    await run(`warm${p.replace(/\W/g, "-")}`, {}, async (page) => {
      await go(page, p);
      await wait(1500);
    }).catch(() => {});
  }
}

const lum = (r, g, b) => {
  const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
/* contrast over the real pixels: each line of text against the 10th and 90th percentile of what is behind
   its letters, with the words hidden (scripts/dev/home-journey-check.mjs's method) */
async function measure(page, scope, size) {
  const lines = await page.evaluate((scope) => {
    const out = [];
    const hd = document.querySelector(".hd");
    const under = hd ? hd.getBoundingClientRect().bottom + 8 : 0;
    for (const root of document.querySelectorAll(scope)) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!n.textContent.trim() || !el.offsetParent) continue;
        if (el.closest(".btn, .claim-pill, .chat-q, .chat-a, .txt, .sr, [hidden], button, input"))
          continue;
        const cs = getComputedStyle(el);
        if (+cs.opacity === 0 || cs.visibility === "hidden") continue;
        /* text on its own solid card is not on the landscape */
        let solid = false;
        for (let p = el; p && p !== root.parentElement; p = p.parentElement) {
          const bg = getComputedStyle(p).backgroundColor;
          const a = bg.match(/[\d.]+/g);
          if (a && (a.length < 4 || +a[3] > 0.85)) {
            solid = true;
            break;
          }
        }
        if (solid) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const size = parseFloat(cs.fontSize);
        for (const r of range.getClientRects()) {
          if (r.width < 8 || r.top < under || r.bottom > innerHeight || r.top < 0) continue;
          out.push({
            text: n.textContent.trim().slice(0, 32),
            color: cs.color
              .match(/[\d.]+/g)
              .slice(0, 3)
              .map((v) => (cs.color.startsWith("color(") ? +v * 255 : +v)),
            need: size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5,
            x: Math.max(0, r.left),
            y: r.top,
            w: Math.min(innerWidth - r.left, r.width),
            h: r.height,
          });
        }
      }
    }
    return out;
  }, scope);
  const hide = await page.addStyleTag({
    content:
      "#main *{color:transparent!important;text-decoration-color:transparent!important;animation-play-state:paused!important;caret-color:transparent!important} #main .flock,#main .fireflies,#main svg{visibility:hidden}",
  });
  await wait(250);
  const { data, info } = await sharp(await page.screenshot({ type: "png" }))
    .raw()
    .toBuffer({ resolveWithObject: true });
  await hide.evaluate((el) => el.remove());
  const scale = info.width / SIZES[size].width;
  const res = [];
  for (const l of lines) {
    const ls = [];
    for (let y = Math.floor((l.y + l.h * 0.24) * scale); y < Math.floor((l.y + l.h * 0.82) * scale); y += 2)
      for (let x = Math.floor(l.x * scale); x < Math.floor((l.x + l.w) * scale); x += 3) {
        const i = (y * info.width + x) * info.channels;
        ls.push(lum(data[i], data[i + 1], data[i + 2]));
      }
    if (!ls.length) continue;
    ls.sort((a, b) => a - b);
    const fg = lum(...l.color);
    const worst = Math.min(
      ...[ls[Math.floor(ls.length * 0.1)], ls[Math.floor(ls.length * 0.9)]].map(
        (bg) => (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
      )
    );
    res.push({ text: l.text, ratio: +worst.toFixed(2), need: l.need });
  }
  return res;
}
/* draw the landscape at exactly the place the page's scroll gives it, so a picture never catches it moving */
async function hold(page, dark) {
  await page.evaluate((night) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    window.__flight?.(p, night);
  }, dark ? 1 : 0);
  await wait(400);
}
async function scrollFilm(page, secs) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const steps = secs * 10;
  for (let i = 1; i <= steps; i++) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), (h * i) / steps);
    await wait(100);
  }
}

if (set === "intro") {
  await warm(["/"]);
  for (const [size, dark] of [
    ["desktop", false],
    ["phone", false],
    ["desktop", true],
    ["phone", true],
  ])
    await run(`intro-${size}-${dark ? "dark" : "light"}`, { size, dark, film: true, seen: false }, async (page, shot) => {
      await go(page, "/");
      await wait(2200);
      await shot("1");
      await wait(1600);
      await shot("2");
      await wait(5500);
      await shot("3");
      /* a reload in the same tab: no intro the second time */
      await page.reload({ waitUntil: "load" });
      await wait(900);
      const again = await page.evaluate(() => document.documentElement.classList.contains("intro-on"));
      say(`${size} ${dark ? "dark" : "light"}: intro on reload ${again ? "PLAYED AGAIN" : "did not play (right)"}`);
    });
  /* the visitor skips it */
  await run(`intro-skip-phone`, { size: "phone", film: true, seen: false }, async (page, shot) => {
    await go(page, "/");
    await wait(1500);
    await page.getByRole("button", { name: "Skip" }).click();
    await wait(800);
    await shot();
    const on = await page.evaluate(() => document.documentElement.className);
    say(`skip: html classes after skip "${on}"`);
  });
  /* reduced motion: no intro at all */
  await run(`intro-reduced`, { seen: false }, async (page, shot) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await go(page, "/");
    await wait(600);
    await shot();
    const on = await page.evaluate(() => document.documentElement.classList.contains("intro-on"));
    say(`reduced motion: intro ${on ? "SHOWN (wrong)" : "not shown (right)"}`);
  });
  await run(`home-scroll-desktop-light`, { film: true }, async (page) => {
    await go(page, "/");
    await wait(4000);
    await scrollFilm(page, 20);
  });
  /* the small print and the guarantee link under the headline, measured along the scroll */
  const report = {};
  for (const [size, dark] of [
    ["desktop", false],
    ["desktop", true],
    ["phone", false],
    ["phone", true],
  ]) {
    const key = `${size}-${dark ? "dark" : "light"}`;
    await run(`claim-${key}`, { size, dark }, async (page, shot) => {
      await go(page, "/");
      await page.waitForSelector("[data-backdrop][data-painted]", { timeout: 60000 }).catch(() => {});
      await wait(2500);
      const bottom = await page.evaluate(() => {
        const f = document.querySelector(".claim .fine");
        return f ? f.getBoundingClientRect().bottom + scrollY : innerHeight;
      });
      const vh = SIZES[size].height;
      const rows = [];
      for (let y = 0; y <= Math.max(0, bottom - 140); y += Math.round(vh / 8)) {
        await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
        await hold(page, dark);
        const m = await measure(page, ".claim .fine, .claim .more", size);
        for (const r of m) rows.push({ y, ...r });
        if (y === 0) await shot("top");
      }
      report[key] = rows;
      const worst = {};
      for (const r of rows) if (!worst[r.text] || r.ratio < worst[r.text].ratio) worst[r.text] = r;
      for (const r of Object.values(worst))
        say(`${key}: "${r.text}" worst ${r.ratio} (need ${r.need}) at scroll ${r.y}${r.ratio < r.need ? "  UNDER" : ""}`);
    });
  }
  writeFileSync(`${OUT}/claim-contrast.json`, JSON.stringify(report, null, 1));
}

const SUBPAGES = [
  "/pricing",
  "/program",
  "/private-tutoring",
  "/schools",
  "/for-tutors",
  "/guarantee",
  "/about",
  "/research",
  "/faq",
  "/call",
  "/terms",
  "/reserve",
];
if (set === "valley") {
  await warm(SUBPAGES);
  for (const [path, dark] of [
    ["/pricing", false],
    ["/about", true],
    ["/guarantee", false],
    ["/program", true],
  ])
    await run(`valley${path.replace(/\W/g, "-")}-${dark ? "dark" : "light"}`, { dark, film: true }, async (page) => {
      await go(page, path);
      await wait(4500);
      await scrollFilm(page, 10);
      await wait(1000);
    });
  for (const [path, size, dark] of [
    ["/schools", "phone", false],
    ["/faq", "phone", true],
  ])
    await run(`valley${path.replace(/\W/g, "-")}-${size}-${dark ? "dark" : "light"}`, { size, dark, film: true }, async (page) => {
      await go(page, path);
      await wait(4500);
      await scrollFilm(page, 8);
    });
  /* no WebGL: the still sky behind */
  await run(`valley-nogl`, {}, async (page, shot) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, ...a) {
        return /webgl/.test(t) ? null : real.call(this, t, ...a);
      };
    });
    await go(page, "/pricing");
    await wait(4000);
    await shot();
  });
  /* every page, light and dark, phone and laptop: a picture of the top and the measured contrast down it */
  const report = {};
  for (const path of SUBPAGES)
    for (const [size, dark] of [
      ["desktop", false],
      ["desktop", true],
      ["phone", false],
      ["phone", true],
    ]) {
      const key = `${path}-${size}-${dark ? "dark" : "light"}`;
      await run(`page${path.replace(/\W/g, "-")}-${size}-${dark ? "dark" : "light"}`, { size, dark }, async (page, shot) => {
        await go(page, path);
        await page.waitForSelector("[data-backdrop][data-painted]", { timeout: 40000 }).catch(() => say(`${key}: valley NOT drawn`));
        await wait(2500);
        await shot();
        const H = await page.evaluate(() => document.documentElement.scrollHeight);
        const vh = SIZES[size].height;
        const bad = [];
        let n = 0;
        for (let y = 0; y < H - vh / 2 && n < 14; y += Math.round(vh * 0.7), n++) {
          await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
          await wait(900);
          await hold(page, dark);
          for (const r of await measure(page, "#main", size)) if (r.ratio < r.need) bad.push({ y, ...r });
        }
        report[key] = bad;
        const uniq = [...new Map(bad.map((b) => [b.text, b])).values()];
        say(`${key}: ${uniq.length ? uniq.length + " lines UNDER" : "all lines pass"}`);
        for (const b of uniq.slice(0, 12)) say(`   ${b.ratio} < ${b.need} at ${b.y}: "${b.text}"`);
      });
    }
  writeFileSync(`${OUT}/valley-contrast.json`, JSON.stringify(report, null, 1));
}


/* where should the subpages rest? the worst pages, measured with the landscape drawn at each candidate place */
const CANDIDATES = (process.env.REST_CANDIDATES || "0.03").split(",").map(Number);
if (set === "rest") {
  const PAGES = ["/schools", "/for-tutors", "/program", "/pricing", "/private-tutoring"];
  await warm(PAGES);
  const fails = {};
  for (const path of PAGES)
    for (const [size, dark] of [
      ["desktop", false],
      ["desktop", true],
      ["phone", false],
      ["phone", true],
    ]) {
      const key = `${path} ${size} ${dark ? "dark" : "light"}`;
      await run(`rest${path.replace(/\W/g, "-")}-${size}-${dark ? "dark" : "light"}`, { size, dark }, async (page, shot) => {
        await go(page, path);
        await page.waitForSelector("[data-backdrop][data-painted]", { timeout: 40000 }).catch(() => say(`${key}: valley NOT drawn`));
        await wait(2500);
        const H = await page.evaluate(() => document.documentElement.scrollHeight);
        const vh = SIZES[size].height;
        let n = 0;
        for (let y = 0; y < H - vh / 2 && n < 7; y += Math.round(vh * 0.9), n++) {
          await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
          await wait(700);
          for (const p of CANDIDATES) {
            await page.evaluate(([p, night]) => {
              const ks = document.getElementById("ks");
              if (ks) ks.dataset.light = night ? "night" : p < 0.13 ? "dawn" : "day";
              window.__flight?.(p, night);
            }, [p, dark ? 1 : 0]);
            await wait(350);
            if (y === 0) await shot(`p${p}`);
            for (const r of await measure(page, "#main", size))
              if (r.ratio < r.need) {
                const k = `${p}`;
                fails[k] ??= {};
                fails[k][`${key} | ${r.text}`] = Math.min(fails[k][`${key} | ${r.text}`] ?? 99, r.ratio) + ` @${y} need ${r.need}`;
              }
          }
        }
      });
      for (const p of CANDIDATES) {
        const mine = Object.entries(fails[`${p}`] ?? {}).filter(([k]) => k.startsWith(key + " |"));
        say(`-- ${key} rest ${p}: ${mine.length} failing`);
        for (const [k, v] of mine) say(`     ${k.slice(key.length + 3)}: ${v}`);
      }
    }
  for (const p of CANDIDATES) {
    const f = fails[`${p}`] ?? {};
    say(`== rest ${p}: ${Object.keys(f).length} failing lines`);
    for (const [k, v] of Object.entries(f)) say(`   ${k}: ${v}`);
  }
}
if (set === "claimpd") {
  await warm(["/"]);
  for (const [size, dark] of [["phone", true], ["phone", false], ["desktop", true]])
    await run(`claim2-${size}-${dark ? "dark" : "light"}`, { size, dark }, async (page, shot) => {
      await go(page, "/");
      await page.waitForSelector("[data-backdrop][data-painted]", { timeout: 60000 }).catch(() => {});
      await wait(2500);
      const vh = SIZES[size].height;
      for (let y = 0; y <= 640; y += Math.round(vh / 8)) {
        await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
        await hold(page, dark);
        for (const r of await measure(page, ".claim .fine, .claim .more", size))
          say(`claim ${size} ${dark ? "dark" : "light"} @${y}: ${r.ratio} (need ${r.need}) "${r.text}"${r.ratio < r.need ? "  UNDER" : ""}`);
        if (y === 0) await shot();
      }
    });
}

/* the same five pages, the same fixed stops, on any ref: totals compare between main (the film) and the valley */
if (set.startsWith("cmp")) {
  const PAGES = ["/schools", "/for-tutors", "/program", "/pricing", "/private-tutoring"];
  const STOPS = { desktop: [0, 800, 1600, 2400, 3200, 4000], phone: [0, 760, 1520, 2280, 3040, 3800, 4560] };
  await warm(PAGES);
  let total = 0;
  for (const path of PAGES)
    for (const [size, dark] of [
      ["desktop", false],
      ["desktop", true],
      ["phone", false],
      ["phone", true],
    ]) {
      const key = `${path} ${size} ${dark ? "dark" : "light"}`;
      const bad = [];
      await run(`${set}${path.replace(/\W/g, "-")}-${size}-${dark ? "dark" : "light"}`, { size, dark }, async (page, shot) => {
        await go(page, path);
        await page.waitForSelector("[data-backdrop][data-painted], [data-backdrop] canvas[data-on]", { timeout: 40000 }).catch(() => {});
        await wait(3000);
        const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        for (const y of STOPS[size]) {
          if (y > H + 10) break;
          await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
          await wait(1200);
          await page.evaluate(() => {
            const ks = document.getElementById("ks");
            if (window.__flight && ks) window.__flight(0.03, ks.dataset.mode === "dark" ? 1 : 0);
          });
          await wait(400);
          await shot(`y${y}`);
          for (const r of await measure(page, "#main", size)) if (r.ratio < r.need) bad.push({ y, ...r });
        }
      });
      total += bad.length;
      say(`-- ${key}: ${bad.length} under`);
      for (const b of bad) say(`     ${b.ratio} < ${b.need} @${b.y}: "${b.text}"`);
    }
  say(`== ${set} total under: ${total}`);
}

/* only the last lines under the bar, each scrolled to three heights on screen, both modes, laptop and phone */
if (set.startsWith("lines")) {
  const T = {
    "/": [".offer .lk"],
    "/program": [".hx-w[data-num]", ".au-sample"],
    "/schools": [".pm-say h2", ".au-sample"],
    "/for-tutors": [".au-sample"],
    "/pricing": [".pz-foot a", ".pl-rib span"],
  };
  await warm(Object.keys(T));
  let under = 0;
  for (const [path, sels] of Object.entries(T))
    for (const [size, dark] of [
      ["desktop", false],
      ["desktop", true],
      ["phone", false],
      ["phone", true],
    ])
      await run(`${set}${path.replace(/\W/g, "-") || "-home"}-${size}-${dark ? "dark" : "light"}`, { size, dark }, async (page, shot) => {
        await go(page, path);
        await page.waitForSelector("[data-backdrop][data-painted], [data-backdrop] canvas[data-on]", { timeout: 40000 }).catch(() => {});
        await wait(3000);
        for (const sel of sels)
          for (const at of [0.3, 0.5, 0.75]) {
            const ok = await page.evaluate(
              ([sel, at]) => {
                const el = document.querySelector(sel);
                if (!el) return false;
                const r = el.getBoundingClientRect();
                scrollTo({ top: scrollY + r.top - innerHeight * at, behavior: "instant" });
                return true;
              },
              [sel, at],
            );
            if (!ok) {
              say(`lines ${path} ${size} ${dark ? "dark" : "light"} ${sel}: not on the page`);
              break;
            }
            await wait(1200);
            if (path !== "/")
              await page.evaluate(() => {
                const ks = document.getElementById("ks");
                if (window.__flight && ks) window.__flight(0.03, ks.dataset.mode === "dark" ? 1 : 0);
              });
            await wait(400);
            await shot(`${sel.replace(/\W+/g, "_")}-${at}`);
            for (const r of await measure(page, sel, size)) {
              if (r.ratio < r.need) under++;
              say(`lines ${path} ${size} ${dark ? "dark" : "light"} @${at}: ${r.ratio} (need ${r.need}) "${r.text}"${r.ratio < r.need ? "  UNDER" : ""}`);
            }
          }
      });
  say(`== ${set} under: ${under}`);
}

/* the question bar's opening exchange (round 2), as it first shows: laptop and phone, light and dark */
if (set === "opener") {
  await warm(["/"]);
  for (const [size, dark] of [
    ["desktop", false],
    ["desktop", true],
    ["phone", false],
    ["phone", true],
  ])
    await run(`opener-${size}-${dark ? "dark" : "light"}`, { size, dark }, async (page, shot) => {
      await go(page, "/");
      await wait(3000);
      const bar = page.locator(".askbar");
      await bar.evaluate((n) => n.scrollIntoView({ block: "end", behavior: "instant" }));
      await wait(1800);
      await shot();
      const box = await bar.evaluate((n) => {
        const r = (n.closest("section") ?? n).getBoundingClientRect();
        return { top: Math.round(r.top), h: Math.round(r.height) };
      });
      say(`opener ${size} ${dark ? "dark" : "light"}: section top ${box.top}, height ${box.h}`);
      const fit = await page.evaluate(() => {
        const r = (q) => document.querySelector(q)?.getBoundingClientRect();
        const note = document.querySelector(".askbar-note");
        return {
          vh: innerHeight,
          form: Math.round(r(".askbar-box")?.bottom ?? -1),
          note: Math.round(r(".askbar-note")?.bottom ?? -1),
          lines: note ? Math.round(note.getBoundingClientRect().height / parseFloat(getComputedStyle(note).lineHeight)) : 0,
          color: note ? getComputedStyle(note).color : "none",
        };
      });
      say(`note ${size} ${dark ? "dark" : "light"}: screen ${fit.vh}, bar bottom ${fit.form}, line bottom ${fit.note}, ${fit.lines} line(s), color ${fit.color}`);
    });
}

/* nothing may cover the question bar's Send button: hit-test its whole area at many scroll places */
if (set === "sendhit") {
  await warm(["/"]);
  let covered = 0;
  for (const size of ["phone360", "phone", "phone430"])
    for (const dark of [false, true])
      await run(`sendhit-${size}-${dark ? "dark" : "light"}`, { size, dark }, async (page, shot) => {
        await go(page, "/");
        await wait(3000);
        await page.locator(".askbar input").fill("Is there a free plan?");
        for (const at of [1, 0.85, 0.6, 0.3, "focus"]) {
          if (at === "focus") await page.locator(".askbar input").focus();
          else
            await page.evaluate((at) => {
              const r = document.querySelector(".askbar-box").getBoundingClientRect();
              scrollTo({ top: scrollY + r.bottom - innerHeight * at, behavior: "instant" });
            }, at);
          await wait(700);
          const hit = await page.evaluate(() => {
            const b = document.querySelector(".askbar-box button");
            const r = b.getBoundingClientRect();
            let bad = 0, n = 0, by = "";
            for (let i = 1; i < 6; i++)
              for (let j = 1; j < 6; j++) {
                const x = r.left + (r.width * i) / 6, y = r.top + (r.height * j) / 6;
                if (y < 0 || y > innerHeight) continue;
                n++;
                const el = document.elementFromPoint(x, y);
                if (!el || !b.contains(el)) { bad++; by = el ? el.className?.baseVal ?? el.className ?? el.tagName : "nothing"; }
              }
            const t = document.querySelector(".theme");
            return { n, bad, by, themeHidden: t ? getComputedStyle(t).visibility === "hidden" : null };
          });
          covered += hit.bad;
          say(`sendhit ${size} ${dark ? "dark" : "light"} @${at}: ${hit.n} points, ${hit.bad} covered${hit.bad ? " by " + hit.by : ""}; switch hidden ${hit.themeHidden}`);
          if (at === 1) await shot("bar");
        }
        /* and far from the bar the switch is back */
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        await page.locator(".askbar input").blur();
        await wait(700);
        await wait(1500);
        const back = await page.evaluate(() => ({
          vis: getComputedStyle(document.querySelector(".theme")).visibility,
          near: document.getElementById("ks").hasAttribute("data-ask-near"),
          note: !!document.querySelector(".kc"),
        }));
        say(`sendhit ${size} ${dark ? "dark" : "light"} at the top: switch ${back.vis}, ask-near ${back.near}, cookie note ${back.note}`);
      });
  say(`== sendhit covered points: ${covered}`);
}
if (set === "ask") {
  /* the robot answers for Claude: a clearly sample reply, taken from the FAQ (no call is made) */
  const SAMPLE =
    "(A sample answer for this film, not Claude.) Yes. The free plan has 100 practice questions and a full-length practice test. No card. No catch.";
  const route = [
    "**/api/ask",
    async (r) => {
      await wait(1800);
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: SAMPLE }) });
    },
  ];
  await warm(["/"]);
  for (const [size, dark] of [
    ["desktop", false],
    ["phone", false],
    ["phone", true],
  ])
    await run(`ask-${size}-${dark ? "dark" : "light"}`, { size, dark, film: true, route }, async (page, shot) => {
      await go(page, "/");
      await wait(3000);
      const field = page.locator(".askbar input");
      await field.evaluate((n) => n.closest(".askbar").scrollIntoView({ block: "center", behavior: "instant" }));
      await wait(1500);
      await field.click();
      await page.keyboard.type("Is there a free plan?", { delay: 70 });
      await wait(400);
      await shot("1");
      await page.keyboard.press("Enter");
      await wait(900);
      await shot("2");
      await wait(3000);
      await shot("3");
    });
}
writeFileSync(`${OUT}/${set}-report.txt`, log.join("\n") + "\n");
await browser.close();
