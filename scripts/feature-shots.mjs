import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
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
  // the films that judge motion run with no WebGL: the portal shows its plain ground and the page
  // runs at full speed (a runner draws WebGL in software, about one frame a second)
  args: ["final", "libfilm", "dishonesty", "dishonesty-admin"].includes(set)
    ? ["--disable-3d-apis"]
    : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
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
      for (const k of ["theme", "karman-theme", "karman-portal-mode", "karman-site-theme"])
        localStorage.setItem(k, d ? "dark" : "light");
    } catch {}
    addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "nextjs-portal{display:none!important}";
      document.head.append(s);
    });
  }, dark);
  const page = await ctx.newPage();
  page.__t0 = Date.now();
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

if (set.startsWith("gap")) {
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
      await wait(6000);
      await say.scrollIntoViewIfNeeded().catch(() => {});
      await wait(1000);
      await shot();
    });

/* ---- Word Line and the flashcards ---- */
const openPractice = async (page, rx, dark, reduced = false) => {
  // a runner draws WebGL in software, about one frame a second, and the sky's opening then takes
  // minutes: it is skipped here as reduced motion skips it, and motion comes back for the page itself
  await page.emulateMedia({ reducedMotion: "reduce" });
  await go(page, `${PORTAL}?page=library&night=${dark ? 1 : 0}`);
  await page
    .locator("[data-ready]")
    .getByRole("button", { name: /^Reading/ })
    .first()
    .click();
  await wait(3000);
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page
    .getByRole("button", { name: "Practice", exact: true })
    .click({ timeout: 15000 })
    .catch(() => {});
  await wait(4000);
  const b = page.getByRole("button", { name: rx }).first();
  await b.scrollIntoViewIfNeeded();
  await b.click();
  await wait(4000);
};
const wordLength = (page) => page.locator('[role="row"]').first().locator("span").count();
const guessesOf = (n) =>
  readFileSync(`public/vocabulary/guesses-${n}.txt`, "utf8")
    .split(/\r?\n/)
    .filter((l) => !l.startsWith("#"))
    .join(",")
    .split(",")
    .map((w) => w.trim().toLowerCase())
    .filter((w) => /^[a-z]+$/.test(w) && w.length === n);
/* the keyboard covered by the bar? the bottom row's lowest point against the bar's top */
const fit = (page) =>
  page.evaluate(() => {
    const keys = document.querySelector('[aria-label="Keyboard"]')?.getBoundingClientRect();
    const bar = document.querySelector('nav[aria-label="Portal"]')?.getBoundingClientRect();
    return {
      keysBottom: Math.round(keys?.bottom ?? -1),
      barTop: Math.round(bar?.top ?? -1),
      scrollY: Math.round(scrollY),
      keyHeight: Math.round(
        document.querySelector("[data-key=q]")?.getBoundingClientRect().height ?? 0
      ),
      keyWidth: Math.round(
        document.querySelector("[data-key=q]")?.getBoundingClientRect().width ?? 0
      ),
      tile: Math.round(
        document.querySelector('[role="row"] span')?.getBoundingClientRect().width ?? 0
      ),
      sideways: document.documentElement.scrollWidth > innerWidth,
    };
  });

if (set === "words") {
  let answer = null;
  // the day's word, found by losing once in a throwaway window (the film then wins)
  await run("word-find", { size: "desktop" }, async (page) => {
    await calm(page);
    await openPractice(page, /^Word ?Line/i, false);
    const n = await wordLength(page);
    const list = guessesOf(n);
    for (let i = 0; i < 6; i++) {
      await page.keyboard.type(list[i * 7], { delay: 30 });
      await page.keyboard.press("Enter");
      await wait(900);
    }
    answer = (await page.locator("h2").first().textContent())?.trim().toLowerCase();
    console.log("ANSWER length", n);
  });
  for (const [size, dark, how] of [
    ["phone", true, "tap"],
    ["desktop", false, "keys"],
  ])
    await run(
      `wordline-${size}-${dark ? "dark" : "light"}`,
      { size, dark, film: true },
      async (page, shot) => {
        await calm(page);
        await openPractice(page, /^Word ?Line/i, dark);
        console.log("FIT", size, JSON.stringify(await fit(page)));
        await shot("1");
        const n = await wordLength(page);
        const list = guessesOf(n).filter((w) => w !== answer);
        const type = async (w) => {
          if (how === "keys") await page.keyboard.type(w, { delay: 160 });
          else
            for (const ch of w) {
              await page.locator(`[data-key="${ch}"]`).click();
              await wait(140);
            }
          if (how === "keys") await page.keyboard.press("Enter");
          else await page.locator('[data-key="enter"]').click();
          await wait(1600);
        };
        await type(list[3]);
        await type(list[11]);
        await page.getByRole("button", { name: "Root", exact: true }).click();
        await wait(1500);
        await shot("2");
        if (answer) await type(answer);
        await wait(2500);
        await shot("3");
      }
    );
  // the fit on three phone sizes, light, and a reload keeps a finished game
  for (const size of process.env.WORDS_ALL ? ["phone", "se", "small"] : ["phone"])
    await run(`wordline-fit-${size}`, { size }, async (page, shot) => {
      await calm(page);
      await openPractice(page, /^Word ?Line/i, false);
      await page.locator('[data-key="a"]').click();
      console.log("FIT", size, JSON.stringify(await fit(page)));
      await shot();
      if (size === "phone" && answer) {
        await page.locator('[data-key="back"]').click();
        for (const ch of answer) await page.locator(`[data-key="${ch}"]`).click();
        await page.locator('[data-key="enter"]').click();
        await wait(3000);
        await page.reload({ waitUntil: "load" });
        await wait(6000);
        await shot("reloaded");
      }
    });
  // flashcards: tap to turn, quick taps, swipe, keys on a laptop, reduced motion
  if (process.env.WORDS_ALL)
    await run("cards-phone-light", { size: "phone", film: true }, async (page, shot) => {
      await calm(page);
      await openPractice(page, /^Flashcards/, false);
      await shot("1");
      const card = page.locator("button[aria-labelledby]").first();
      await card.click();
      await wait(1400);
      await shot("2");
      for (let i = 0; i < 5; i++) {
        await card.click();
        await wait(90);
      }
      await wait(1200);
      const box = await card.boundingBox();
      const swipe = async (dx) => {
        const y = box.y + box.height / 2;
        const x = box.x + box.width / 2;
        const cdp = await page.context().newCDPSession(page);
        const pt = (px) => [{ x: px, y }];
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(x) });
        for (let k = 1; k <= 6; k++)
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: pt(x + (dx * k) / 6),
          });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await wait(1000);
      };
      await swipe(-140);
      await swipe(-140);
      await shot("3");
      await swipe(140);
      await page.getByRole("button", { name: "Vocabulary", exact: true }).click();
      await wait(1200);
      await card.click();
      await wait(1500);
      await shot("4");
    });
  if (process.env.WORDS_ALL)
    await run("cards-desktop-dark", { dark: true, film: true }, async (page, shot) => {
      await calm(page);
      await openPractice(page, /^Flashcards/, true);
      await page.keyboard.press("Space");
      await wait(1200);
      await shot("1");
      await page.keyboard.press("ArrowRight");
      await wait(900);
      await page.keyboard.press("ArrowRight");
      await wait(900);
      await page.keyboard.press("ArrowLeft");
      await wait(900);
      await shot("2");
    });
  if (process.env.WORDS_ALL)
    await run("cards-phone-reduced", { size: "phone", reduced: true }, async (page, shot) => {
      await calm(page);
      await openPractice(page, /^Flashcards/, false, true);
      await page.locator("button[aria-labelledby]").first().click();
      await wait(800);
      await shot();
    });
  if (process.env.WORDS_ALL)
    await run("daily", { size: "phone" }, async (page, shot) => {
      await calm(page);
      await go(page, "/learn/daily");
      await wait(8000);
      await shot();
    });
}

/* ---- the invite pages: links made in this runner's own fresh database ---- */
if (set === "join") {
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const ids = {};
  for (const c of [
    "dev_seed_student_fresh",
    "dev_seed_parent",
    "dev_seed_tutor",
    "dev_seed_student_mid",
  ]) {
    const { data } = await db.from("users").select("id").eq("clerk_id", c).single();
    ids[c] = data.id;
  }
  const hash = (t) => createHash("sha256").update(t).digest("hex");
  const tok = () => randomBytes(32).toString("base64url");
  const now = Date.now();
  const day = 86400000;
  const parentLink = async (extra = {}) => {
    const t = tok();
    const { error } = await db.from("parent_invites").insert({
      student_user_id: ids.dev_seed_student_fresh,
      token_hash: hash(t),
      code_hash: hash(tok()),
      created_at: new Date(now - day).toISOString(),
      expires_at: new Date(now + 10 * day).toISOString(),
      ...extra,
    });
    if (error) console.log("INSERT", JSON.stringify(error));
    return `/join/parent/${t}`;
  };
  const studentLink = async (extra = {}) => {
    const t = tok();
    const { error } = await db.from("student_invites").insert({
      parent_user_id: ids.dev_seed_parent,
      token_hash: hash(t),
      expires_at: new Date(now + 5 * day).toISOString(),
      ...extra,
    });
    if (error) console.log("INSERT", JSON.stringify(error));
    return `/join/student/${t}`;
  };
  const as = (page, who) => page.context().addCookies([{ name: "kp-dev-as", value: who, url: B }]);
  const P = {
    open: await parentLink(),
    open2: await parentLink(),
    open3: await parentLink(),
    expired: await parentLink({ expires_at: new Date(now - day).toISOString() }),
    taken: await parentLink({
      claimed_by_user_id: ids.dev_seed_tutor,
      claimed_at: new Date(now).toISOString(),
    }),
  };
  const S = {
    connect: await studentLink(),
    decline: await studentLink(),
    open: await studentLink(),
    expired: await studentLink({
      created_at: new Date(now - 9 * day).toISOString(),
      expires_at: new Date(now - 2 * day).toISOString(),
    }),
    used: await studentLink({ declined_at: new Date(now).toISOString() }),
  };
  const press = async (page, rx) => {
    await page.getByRole("button", { name: rx }).first().click();
    await page.waitForLoadState("load");
    await wait(4000);
  };
  // films: the parent's way through, on a laptop and a phone
  for (const [size, dark, link] of [
    ["desktop", false, P.open],
    ["phone", true, P.open2],
  ])
    await run(
      `join-parent-${size}-${dark ? "dark" : "light"}`,
      { size, dark, film: true },
      async (page, shot) => {
        await as(page, "dev_seed_parent");
        await go(page, link);
        await wait(5000);
        await shot("1");
        await press(page, /^Ask .* to confirm/);
        await shot("2");
        await go(page, link);
        await wait(3000);
        await shot("3");
      }
    );
  // every other state, phone light and laptop dark
  const states = [
    ["parent-own", "dev_seed_student_fresh", P.open3],
    ["parent-tutor", "dev_seed_tutor", P.open3],
    ["parent-expired", "dev_seed_parent", P.expired],
    ["parent-taken", "dev_seed_parent", P.taken],
    ["parent-bad", "dev_seed_parent", "/join/parent/not-a-real-link"],
    ["student-open", "dev_seed_student_fresh", S.open],
    ["student-own", "dev_seed_parent", S.open],
    ["student-wrong", "dev_seed_tutor", S.open],
    ["student-expired", "dev_seed_student_fresh", S.expired],
    ["student-used", "dev_seed_student_fresh", S.used],
    ["student-bad", "dev_seed_student_fresh", "/join/student/nope"],
  ];
  for (const [size, dark] of [
    ["phone", false],
    ["desktop", true],
    ["desktop", false],
  ])
    for (const [name, who, link] of states)
      await run(
        `join-${name}-${size}-${dark ? "dark" : "light"}`,
        { size, dark },
        async (page, shot) => {
          await as(page, who);
          await go(page, link);
          await wait(4000);
          await shot();
          if (name === "parent-tutor" && !dark) {
            await press(page, /^Ask .* to confirm/);
            await shot("pressed");
          }
        }
      );
  // the buttons that leave: connect, do not connect, sign in with another account
  for (const [name, rx, link, who] of [
    ["student-connect", /^Connect$/, S.connect, "dev_seed_student_fresh"],
    ["student-decline", /^Don.t connect$/, S.decline, "dev_seed_student_fresh"],
    ["parent-switch", /^Sign in with another account$/, P.expired, "dev_seed_parent"],
  ])
    await run(`join-${name}`, { size: "phone" }, async (page, shot) => {
      await as(page, who);
      await go(page, link);
      await wait(3000);
      await press(page, rx);
      console.log(
        "LANDED",
        name,
        page
          .url()
          .replace(B, "")
          .replace(/[A-Za-z0-9_-]{40,}/, "<token>")
      );
      await shot();
    });
}

if (set === "final") {
  // the day's word from the app's own pure function (src/lib/vocabulary/wordline.ts), never from
  // the page: the robot and the browser share this runner's clock and time zone
  const answer = execFileSync(
    "npx",
    [
      "tsx",
      "-e",
      'import { dailyAnswer, localDay } from "./src/lib/vocabulary/wordline"; process.stdout.write(dailyAnswer(localDay(new Date())).word)',
    ],
    { encoding: "utf8" }
  ).trim();
  console.log("ANSWER length", answer.length);
  // is the word anywhere in what the server sent the page before the game is over?
  await run("wordline-win-phone-light", { size: "phone", film: true }, async (page, shot) => {
    await calm(page);
    const bodies = [];
    page.on("response", async (r) => {
      const t = (r.headers()["content-type"] ?? "").includes("text")
        ? await r.text().catch(() => "")
        : "";
      if (t) bodies.push({ url: r.url(), t });
    });
    await openPractice(page, /^Word ?Line/i, false);
    const html = await page.content();
    const inHtml = new RegExp(`\\b${answer}\\b`, "i").test(
      html.replace(/<script[\s\S]*?<\/script>/g, "")
    );
    const inData = bodies.filter(
      (b) => !/\.js(\?|$)/.test(b.url) && new RegExp(`\\b${answer}\\b`, "i").test(b.t)
    );
    console.log(
      "WORD ON PAGE",
      inHtml,
      "IN NON-SCRIPT RESPONSES",
      inData.map((b) => b.url.replace(B, "")).join(" ")
    );
    await page.evaluate(() => window.__mark?.("start"));
    console.log("AT empty board", Date.now() - page.__t0);
    await shot("1");
    const list = guessesOf(answer.length).filter((w) => w !== answer);
    const tap = async (w) => {
      for (const ch of w) {
        await page.locator(`[data-key="${ch}"]`).click();
        await wait(110);
      }
      await page.locator('[data-key="enter"]').click();
      await wait(1300);
    };
    await tap(list[5]);
    await tap(list[40]);
    await tap(answer);
    await wait(1500);
    await shot("2");
    // a reload starts the portal on the Library; open Word Line again: the finished game is there
    await page.reload({ waitUntil: "load" });
    console.log("AT reload", Date.now() - page.__t0);
    await openPractice(page, /^Word ?Line/i, false);
    console.log("AT back on Word Line", Date.now() - page.__t0);
    await wait(2000);
    await shot("3");
  });
  await run("cards-phone-light", { size: "phone", film: true }, async (page, shot) => {
    await calm(page);
    await openPractice(page, /^Flashcards/, false);
    const card = page.locator("button[aria-labelledby]").first();
    await card.waitFor();
    await wait(1500);
    console.log("AT cards", Date.now() - page.__t0);
    await wait(1000);
    await card.click();
    await wait(1800);
    await shot("back");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await wait(1200);
    await page.locator("button[aria-labelledby]").first().click();
    await wait(1800);
    await shot("back2");
    await wait(500);
  });
}
if (set === "libfilm")
  await run("library-open-phone", { size: "phone", film: true }, async (page) => {
    await calm(page);
    await go(page, `${PORTAL}?page=progress`);
    await wait(8000);
    await page.locator('nav[aria-label="Portal"] button[aria-label="Library"]:visible').click();
    await wait(4000);
    await page
      .locator("[data-ready]")
      .getByRole("button", { name: /^Reading/ })
      .first()
      .click();
    await wait(5000);
  });

/* "Possible academic dishonesty detected" (run 4): the tutor's card, "See the questions", the roster note and
   "Not an issue", on a phone and a laptop, light and dark. The sample student is renamed Sofia Reyes
   and given made-up answers by scripts/dev/seed-dishonesty.sql; the switch is turned on only on the
   runner's copy. */
if (set === "dishonesty") {
  const STUDENT = "dev_seed_student_mid";
  const TITLE = "Possible academic dishonesty detected";
  for (const size of ["phone", "desktop"])
    for (const dark of [false, true]) {
      const tag = `${size}-${dark ? "dark" : "light"}`;
      await run(`dishonesty-${tag}`, { size, dark }, async (page, shot) => {
        await go(page, `/tutor?student=${STUDENT}&night=${dark ? 1 : 0}`);
        await page.getByRole("heading", { name: TITLE }).waitFor({ timeout: 120000 });
        await wait(1500);
        await shot("card");
        const card = await page.evaluate((t) => {
          const h = [...document.querySelectorAll("h2")].find((x) => x.textContent === t);
          return h?.closest("section")?.innerText ?? null;
        }, TITLE);
        console.log("CARD", tag, JSON.stringify(card));
        await page.getByRole("button", { name: "See the questions" }).click();
        await page.getByRole("dialog").waitFor();
        await wait(1200);
        await shot("questions");
        // the sheet's body scrolls under a title row that stays put: scroll it to the last row and
        // log where the title, the last row and the phone's bar of five sit
        const where = await page.getByRole("dialog").evaluate((d) => {
          const body = [...d.querySelectorAll("*")].find(
            (x) => getComputedStyle(x).overflowY === "auto" && x.scrollHeight > x.clientHeight
          );
          (body ?? d).scrollTo(0, (body ?? d).scrollHeight);
          const rows = d.querySelectorAll("li");
          const last = rows[rows.length - 1]?.getBoundingClientRect();
          const box = d.getBoundingClientRect();
          const title = d.querySelector("h2")?.getBoundingClientRect();
          const bar = document.querySelector("nav")?.getBoundingClientRect();
          const top = document.elementFromPoint(box.left + 20, box.bottom - 8);
          return {
            view: innerHeight,
            sheet: [Math.round(box.top), Math.round(box.bottom)],
            title: title && [Math.round(title.top), Math.round(title.bottom)],
            lastRow: last && [Math.round(last.top), Math.round(last.bottom)],
            bar: bar && [Math.round(bar.top), Math.round(bar.bottom)],
            barOverSheet: !!top?.closest("nav"),
          };
        });
        console.log("SHEET", tag, JSON.stringify(where));
        await wait(600);
        await shot("questions-end");
        await page.keyboard.press("Escape");
        await wait(600);
        await go(page, `/tutor?page=students&night=${dark ? 1 : 0}`);
        await page.getByText("Possible dishonesty").first().waitFor({ timeout: 120000 });
        await wait(1200);
        await shot("roster");
      });
    }
  await run("dishonesty-dismiss-desktop-light", { size: "desktop" }, async (page, shot) => {
    await go(page, `/tutor?student=${STUDENT}&night=0`);
    await page.getByRole("heading", { name: TITLE }).waitFor({ timeout: 120000 });
    await page.getByRole("button", { name: "Not an issue" }).click();
    await page.getByRole("heading", { name: TITLE }).waitFor({ state: "detached" });
    await wait(800);
    await shot("after");
    await go(page, `/tutor?student=${STUDENT}&night=0`);
    await wait(12000);
    console.log("AFTER RELOAD CARD", await page.getByRole("heading", { name: TITLE }).count());
    await shot("after-reload");
  });
}

/* The admin's view of the card (run 5): an admin sees who said "Not an issue" and when. The tutor
   dev_seed_tutor's earlier dismissal is put in by feature-shots.yml; the robot signs in as the
   sample admin dev_seed_admin. */
if (set === "dishonesty-admin") {
  const STUDENT = "dev_seed_student_mid";
  const TITLE = "Possible academic dishonesty detected";
  for (const [size, dark] of [
    ["desktop", false],
    ["phone", true],
  ])
    await run(
      `dishonesty-admin-${size}-${dark ? "dark" : "light"}`,
      { size, dark },
      async (page, shot) => {
        await go(page, `/tutor?student=${STUDENT}&night=${dark ? 1 : 0}`);
        await page.getByRole("heading", { name: TITLE }).waitFor({ timeout: 120000 });
        await wait(1500);
        const card = page
          .locator("section", { has: page.getByRole("heading", { name: TITLE }) })
          .first();
        await card.scrollIntoViewIfNeeded();
        await wait(600);
        await shot("card");
        console.log("ADMIN CARD", size, JSON.stringify(await card.innerText()));
      }
    );
}

await browser.close();
