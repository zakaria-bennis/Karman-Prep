// Whether two copies of the site look the same, to the pixel and to the last computed style of every element:
//
//   node scripts/dev/site-speed/same-look.mjs http://localhost:3401 http://localhost:3402 --pages /,/pricing
//     [--screens student,admin | "Home,People"] [--fill cohort=<id>]   the portals, as screens.mjs lists them
//     [--out folder] [--looks phone,laptop] [--modes dark,light] [--lanes 3] [--motion]
//
// Each page is opened in both, held still (reduced motion, the same clock and the same dice), scrolled through once so
// that everything has loaded, and compared whole. --motion leaves its movement on and jumps to the end of it. The live
// valley is not drawn (its photograph is), so it is not compared here. A variable that one
// copy never registers is left out. Says what differs and keeps the pictures of it.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { publicPages } from "../public-pages.mjs";
import { chosen } from "./screens.mjs";

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i > -1 ? args[i + 1] : fallback;
};
const [A, B] = args.filter((a) => a.startsWith("http"));
const pages = args.includes("--screens")
  ? chosen(arg("screens"), arg("fill", ""))
  : arg("pages", publicPages().join(","))
      .split(",")
      .map((path) => ({ path, name: path }));
const out = arg("out", "same-look");
const motion = args.includes("--motion");
mkdirSync(out, { recursive: true });
const SIZES = { phone: [390, 844], tablet: [820, 1180], laptop: [1440, 900] };

/** Runs in the page: one line for each element, with every style it ended up with and where it stands. */
function styles() {
  const rows = [];
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("script, style, template, link, next-route-announcer")) continue;
    for (const part of [null, "::before", "::after"]) {
      const s = getComputedStyle(el, part);
      if (part && (s.content === "none" || s.content === "normal")) continue;
      const box = el.getBoundingClientRect();
      const own = {};
      for (const p of s)
        own[p] = s
          .getPropertyValue(p)
          .replaceAll(location.origin, "")
          .replace(/_r_\w+?_(?!\w*_)/gi, "_");
      own.box = [box.x, box.y + scrollY, box.width, box.height].map((n) => Math.round(n)).join();
      rows.push([`${el.tagName}.${el.getAttribute("class") ?? ""}${part ?? ""}`, own]);
    }
  }
  return rows;
}

async function look(browser, base, { path, as }, size, mode) {
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] },
    colorScheme: mode,
    reducedMotion: motion ? "no-preference" : "reduce",
    serviceWorkers: "block",
    extraHTTPHeaders: { "cf-ipcountry": "US" },
  });
  await context.addCookies(
    [["__clerk_db_jwt", "none"], ["__client_uat", "0"], ...(as ? [["kp-dev-as", as]] : [])].map(
      ([name, value]) => ({ name, value, url: base })
    )
  );
  const page = await context.newPage();
  await page.route(/^https:/, (r) => r.abort());
  await page.addInitScript(() => {
    let n = 1;
    Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const real = Date;
    const off = real.now() - new real("2027-01-04T18:00:00Z").getTime();
    window.Date = class extends real {
      constructor(...a) {
        super(...(a.length ? a : [real.now() - off]));
      }
      static now() {
        return Math.floor((real.now() - off) / 60000) * 60000;
      }
    };
  });
  const answer = await page.goto(base + path, { waitUntil: "load", timeout: 45_000 });
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await document.fonts.ready;
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.7) {
      scrollTo({ top: y, behavior: "instant" });
      await wait(120);
    }
    scrollTo({ top: 0, behavior: "instant" });
    await wait(2500);
    for (const a of document.getAnimations().filter((x) => x.timeline === document.timeline))
      try {
        if (a.effect.getComputedTiming().endTime === Infinity) {
          a.pause();
          a.currentTime = 0;
        } else a.finish();
      } catch {
        // it has just been taken away
      }
    for (const v of document.querySelectorAll("video")) {
      v.pause();
      v.currentTime = 0;
    }
    await wait(300);
  });
  const rows = await page.evaluate(styles);
  // screen by screen, as a visitor sees it: one picture of a whole page draws what follows the scroll in no true place
  const pictures = [];
  const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const stops = Math.min(12, Math.ceil(end / (size[1] * 0.9)));
  for (let n = 0; n <= stops; n++) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), (end * n) / (stops || 1));
    await page.waitForTimeout(700);
    pictures.push(await page.screenshot());
  }
  await context.close();
  return { status: answer.status(), rows, pictures };
}

/** What is not the same in two looks at a page. */
async function differences(a, b) {
  const found = [];
  if (a.status !== b.status) found.push(`answers ${a.status} and ${b.status}`);
  if (a.rows.length !== b.rows.length) found.push(`${a.rows.length} and ${b.rows.length} elements`);
  let odd = 0;
  for (let i = 0; i < Math.min(a.rows.length, b.rows.length); i++) {
    const [who, x] = a.rows[i];
    const y = b.rows[i][1];
    const props = Object.keys(x).filter((p) => p in y && x[p] !== y[p]);
    if (props.length && odd++ < 3)
      found.push(
        `${who.slice(0, 80)}: ${props
          .slice(0, 5)
          .map((p) => `${p} ${x[p].slice(0, 60)} > ${y[p]?.slice(0, 60)}`)
          .join("; ")}`
      );
  }
  if (odd) found.push(`${odd} elements differ`);
  for (let n = 0; n < Math.max(a.pictures.length, b.pictures.length); n++) {
    if (!a.pictures[n] || !b.pictures[n]) {
      found.push("one page is longer");
      break;
    }
    const [p, q] = await Promise.all(
      [a, b].map((s) => sharp(s.pictures[n]).removeAlpha().raw().toBuffer())
    );
    let off = 0;
    let most = 0;
    for (let i = 0; i < p.length; i += 3) {
      const d = Math.max(...[0, 1, 2].map((k) => Math.abs(p[i + k] - q[i + k])));
      // one step in 255 is how the same blur comes out twice
      if (d > 1) off++;
      if (d > most) most = d;
    }
    if (off) found.push(`screen ${n}: ${off} pixels differ, the most by ${most} of 255`);
  }
  return found;
}

const jobs = pages.flatMap((screen) =>
  arg("looks", "phone,laptop")
    .split(",")
    .flatMap((size) =>
      arg("modes", "dark,light")
        .split(",")
        .map((mode) => ({ screen, size, mode }))
    )
);
let bad = 0;
async function lane() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  for (let job; (job = jobs.shift()); ) {
    const name = `${job.screen.area ?? ""} ${job.screen.name} ${job.size} ${job.mode}`.trim();
    try {
      // something that plays all the time is caught at another moment: they are the same if any two looks are
      const seen = [[], []];
      let a, b, found;
      for (let n = 0; n < 4 && (!found || found.length); n++) {
        const now = await Promise.all(
          [A, B].map((base) => look(browser, base, job.screen, SIZES[job.size], job.mode))
        );
        now.forEach((l, k) => seen[k].push(l));
        for (const x of seen[0])
          for (const y of seen[1]) {
            if (found && (!found.length || (x !== now[0] && y !== now[1]))) continue;
            const other = await differences(x, y);
            if (!found || other.length < found.length) [a, b, found] = [x, y, other];
          }
      }
      console.log(
        `${found.length ? "DIFFERENT" : "same"}  ${name}  (${a.rows.length} elements, ${a.status})`
      );
      for (const f of found) console.log(`     ${f}`);
      if (found.length) {
        bad++;
        const file = `${out}/${name.replace(/[^\w]+/g, "-")}`;
        for (const f of found) {
          const n = f.match(/^screen (\d+)/)?.[1];
          if (!n) continue;
          await sharp(a.pictures[n]).toFile(`${file}-${n}-a.png`);
          await sharp(b.pictures[n]).toFile(`${file}-${n}-b.png`);
        }
      }
    } catch (e) {
      bad++;
      console.log(`FAILED  ${name}  ${e.message.split("\n")[0]}`);
    }
  }
  await browser.close();
}
await Promise.all(Array.from({ length: Number(arg("lanes", "2")) }, lane));
console.log(bad ? `${bad} differ` : "all the same");
