// The public site's click-through, run before launch: every page, at 1440 and at 390, one headless page
// at a time. For each page it records:
//   - every link: where it goes (status and final address), with dead ends, 404s, loops and links to
//     the coming-soon page marked; a link to a spot on a page (#name) must find that spot;
//   - every button (not ones that send, pay or sign in with another company): whether pressing it
//     visibly does anything (the address, a dialog, its own state, the page, the scroll, the theme);
//   - errors in the browser console, requests that failed or answered 400 or more;
//   - sideways scroll at 390;
//   - the phone menu at 390: opens, closes with Escape, closes with its own button;
//   - the keyboard: Tab from the top through the top bar (in order, each stop visible, each with a
//     ring) and through the page's first form (fields in reading order).
// It presses no submit button and fills in nothing, so it writes nothing but page-view events.
//
// Each page at each width is saved as it finishes (--state, a folder of one file per page and width), and the
// report is written again after every page from everything saved. So a run cut short loses only the page it
// was on, and the next run skips what is saved (--fresh starts over). Long runs of the same kind of button
// (a calendar's times) are sampled: the first, the middle and the last are pressed, and the count is noted.
//
// Usage (dev server running, signed out, launched mode):
//   node scripts/dev/site-click-through.mjs [--base http://localhost:3612] [--out CLICKS.md]
//     [--state <folder>, default beside --out] [--pages /a,/b] [--sizes 1440,390] [--minutes 10] [--fresh]
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const arg = (k, d) => {
  const i = process.argv.indexOf("--" + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const BASE = arg("base", "http://localhost:3612").replace(/\/$/, "");
const OUT = arg("out", "CLICKS.md");
const STATE = arg("state", path.join(path.dirname(OUT), "clicks-state"));
const MINUTES = Number(arg("minutes", "0")) || Infinity;
if (process.argv.includes("--fresh")) fs.rmSync(STATE, { recursive: true, force: true });
fs.mkdirSync(STATE, { recursive: true });
const SIZES = arg("sizes", "1440,390").split(",").map(Number);
const ALL_PAGES = [
  "/",
  "/program",
  "/private-tutoring",
  "/private-tutoring/start",
  "/call",
  "/pricing",
  "/guarantee",
  "/schools",
  "/for-tutors",
  "/faq",
  "/about",
  "/research",
  "/terms",
  "/privacy",
  "/refunds",
  "/cookies",
  "/reserve",
  "/reserve/welcome?r=click-through-made-up",
  "/billing",
  "/auth/sign-in",
  "/auth/sign-up",
  "/onboarding",
  "/no-such-page-click-through",
];
const PAGES = arg("pages", ALL_PAGES.join(",")).split(",");
/** A run of this many buttons of one kind side by side is sampled: first, middle and last. */
const SAMPLE_FROM = 6;
/** On localhost, Clerk's live keys answer 400 to these: not the page's fault. */
const LOCAL = /\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE + "/");
const LOCAL_NOISE = /clerk\.karmanprep\.com\/v1\/(client|environment)/;

/** Buttons never pressed: they send, pay, or leave for another company's sign-in. */
const NEVER =
  /pay|buy|checkout|send|submit|book|reserve my|delete|sign out|remove|confirm|continue with|google|apple|microsoft|facebook|allow all|essentials only/i;
/** Console noise that is not the page's fault in local development. */
const NOISE =
  /Download the React DevTools|\[Fast Refresh\]|\[HMR\]|clerk.*development|favicon|hydrat|Failed to load resource/i; // (failed loads are listed once, as requests)

/** Where each address ends up, for this run (links repeat from page to page). */
const linkCache = new Map();
/** The page being checked: its passes, failures and notes, saved when it finishes. */
let cur = null;
const pass = () => cur.passes++;
const bad = (page, size, kind, what, detail) => cur.fail.push({ page, size, kind, what, detail });
const started = Date.now();
const late = () => Date.now() - started > MINUTES * 60_000;
const slug = (route, size) =>
  `${route.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home"}@${size}.json`;

const browser = await chromium.launch({
  headless: true,
  channel: process.env.PW_BUNDLED ? undefined : "chrome",
});

/** Where an address ends up: status and final address, following redirects; loops are reported. */
async function follow(ctx, href) {
  if (linkCache.has(href)) return linkCache.get(href);
  let out;
  try {
    const res = await ctx.request.get(href, { maxRedirects: 10, timeout: 120000 });
    out = { status: res.status(), final: res.url() };
  } catch (e) {
    const msg = String(e);
    out = {
      status: 0,
      final: "",
      error: /redirect/i.test(msg) ? "redirect loop" : msg.split("\n")[0].slice(0, 120),
    };
  }
  linkCache.set(href, out);
  return out;
}

/** Put in every page before it runs (addInitScript): whether an element can be seen and used. */
function installVisible() {
  window.__kpVisible = (e) => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return (
      r.width > 0 &&
      r.height > 0 &&
      cs.visibility !== "hidden" &&
      cs.display !== "none" &&
      !e.closest("[inert],[aria-hidden=true],nextjs-portal")
    );
  };
}

async function load(page, route) {
  await page.goto(BASE + route, { waitUntil: "load", timeout: 180000 });
  await page.waitForTimeout(600);
}

/** Marks every visible button with its number (data-kp-ct), so a press finds the same one again. */
const tagButtons = (page) =>
  page.evaluate(() => {
    const parents = new Map();
    return [...document.querySelectorAll("button,[role=button],[role=tab],[role=switch],summary")]
      .filter(window.__kpVisible)
      .map((e, i) => {
        e.setAttribute("data-kp-ct", String(i));
        // one kind: the same parent and the same role (the days of a calendar, its times)
        const p = e.parentElement;
        if (!parents.has(p)) parents.set(p, parents.size);
        return {
          i,
          group: `${parents.get(p)}:${e.getAttribute("role") || e.tagName}`,
          on: ["aria-checked", "aria-selected", "aria-pressed"].some(
            (a) => e.getAttribute(a) === "true"
          ),
          text: (e.innerText || e.getAttribute("aria-label") || e.title || "")
            .trim()
            .replace(/\s+/g, " ")
            .slice(0, 50),
          submit:
            (e.getAttribute("type") ||
              (e.tagName === "BUTTON" && e.closest("form") ? "submit" : "")) === "submit",
          disabled: e.disabled || e.getAttribute("aria-disabled") === "true",
        };
      });
  });

/** A snapshot of everything a button press could visibly change. */
const snap = (page, i) =>
  page.evaluate((i) => {
    const b = document.querySelector(`[data-kp-ct="${i}"]`);
    const ks = document.getElementById("ks");
    return {
      url: location.href,
      dlg: document.querySelectorAll("[role=dialog]:not([hidden]),dialog[open]").length,
      html: document.body.innerHTML.length,
      y: Math.round(scrollY),
      mode: (ks && ks.dataset.mode) || document.documentElement.className,
      own: b
        ? ["aria-expanded", "aria-pressed", "aria-selected", "aria-checked", "class", "data-state"]
            .map((a) => b.getAttribute(a))
            .join("|")
        : "gone",
      open: [...document.querySelectorAll("details")].filter((d) => d.open).length,
      // a strip or list that scrolls inside the page (a calendar's "Later days")
      boxes: [...document.querySelectorAll("body *")]
        .filter((e) => e.scrollLeft || e.scrollTop)
        .map((e) => Math.round(e.scrollLeft + e.scrollTop))
        .join(","),
    };
  }, i);

/** Checks one page at one width. Returns false when the time ran out partway (nothing is saved then). */
async function checkPage(ctx, page, route, size) {
  cur = { route, size, passes: 0, fail: [], redirects: {}, external: [], info: null };
  const errors = [];
  const failedReq = [];
  const onConsole = (m) =>
    m.type() === "error" && !NOISE.test(m.text()) && errors.push(m.text().slice(0, 200));
  const onPageError = (e) => errors.push("uncaught: " + String(e).slice(0, 200));
  const onReqFail = (r) => {
    const why = r.failure()?.errorText ?? "";
    // a navigation or prefetch cut short by the next one is not a failure
    if (/ERR_ABORTED|NS_BINDING_ABORTED/.test(why)) return;
    if (LOCAL && LOCAL_NOISE.test(r.url())) return;
    failedReq.push(`${r.method()} ${r.url().replace(BASE, "")} ${why}`);
  };
  const onResponse = (r) => {
    if (r.status() >= 400 && !/favicon/.test(r.url()) && !(LOCAL && LOCAL_NOISE.test(r.url())))
      failedReq.push(`${r.request().method()} ${r.url().replace(BASE, "")} ${r.status()}`);
  };
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("requestfailed", onReqFail);
  page.on("response", onResponse);
  try {
    await load(page, route);
  } catch (e) {
    bad(route, size, "page", "did not load", String(e).split("\n")[0].slice(0, 160));
    return save(route, size, null);
  }
  const landed = page.url().replace(BASE, "");
  const status = await page.evaluate(() => document.title);

  // ---- sideways scroll (phone)
  if (size < 768) {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    over > 0
      ? bad(route, size, "layout", "sideways scroll", `${over}px wider than the screen`)
      : pass();
  }

  // ---- links
  const links = await page.evaluate(() => {
    const isVis = window.__kpVisible;
    return [...document.querySelectorAll("a")].filter(isVis).map((a) => ({
      text: (a.innerText || a.getAttribute("aria-label") || a.title || "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 60),
      raw: a.getAttribute("href"),
      href: a.href,
      blank: a.target === "_blank",
      rel: a.rel || "",
    }));
  });
  for (const l of links) {
    const label = `"${l.text || "(no text)"}" → ${l.raw ?? "(no href)"}`;
    if (!l.raw || l.raw === "#" || /^javascript:/i.test(l.raw)) {
      bad(route, size, "link", label, "goes nowhere");
      continue;
    }
    if (!l.text) bad(route, size, "link", label, "has no text or label for a screen reader");
    if (/^(mailto|tel|sms):/i.test(l.raw)) {
      pass();
      continue;
    }
    const u = new URL(l.href);
    if (u.origin !== new URL(BASE).origin) {
      if (l.blank && !/noopener|noreferrer/.test(l.rel))
        bad(route, size, "link", label, "opens a new tab without noopener");
      else pass();
      if (!cur.external.includes(l.href)) cur.external.push(l.href);
      continue;
    }
    // a spot on this page
    if (u.hash && u.pathname === new URL(page.url()).pathname) {
      const id = decodeURIComponent(u.hash.slice(1));
      const found = await page.evaluate(
        (id) => !!document.getElementById(id) || !!document.getElementsByName(id).length,
        id
      );
      found ? pass() : bad(route, size, "link", label, `no spot named #${id} on this page`);
      continue;
    }
    const target = u.origin + u.pathname + u.search;
    const r = await follow(ctx, target);
    const final = r.final.replace(BASE, "");
    if (r.error) bad(route, size, "link", label, r.error);
    else if (r.status >= 400) bad(route, size, "link", label, `answers ${r.status} (${final})`);
    else if (/\/coming-soon/.test(final))
      bad(route, size, "link", label, "lands on the coming-soon page");
    else pass();
    if (!r.error && r.status < 400 && new URL(r.final).pathname !== u.pathname)
      cur.redirects[target.replace(BASE, "")] = final;
  }

  // ---- phone menu
  if (size < 768) {
    // :visible, because the top bar also holds a hidden account button with aria-expanded (found 2026-12-07)
    const menu = page
      .locator("header button[aria-expanded]:visible, .hd button[aria-expanded]:visible")
      .first();
    if (await menu.count()) {
      const state = () => menu.getAttribute("aria-expanded");
      try {
        await menu.click({ timeout: 5000 });
        await page.waitForTimeout(500);
        const opened = (await state()) === "true";
        const panelShows = await page.evaluate(() => {
          const isVis = window.__kpVisible;
          const b = [
            ...document.querySelectorAll("header button[aria-expanded], .hd button[aria-expanded]"),
          ].find((x) => x.offsetWidth > 0);
          const id = b && b.getAttribute("aria-controls");
          const el = id && document.getElementById(id);
          return el ? isVis(el) : null;
        });
        opened && panelShows !== false
          ? pass()
          : bad(
              route,
              size,
              "menu",
              "phone menu",
              `did not open (aria-expanded ${await state()}, panel shown ${panelShows})`
            );
        await page.keyboard.press("Escape");
        await page.waitForTimeout(500);
        (await state()) === "false"
          ? pass()
          : bad(route, size, "menu", "phone menu", "Escape did not close it");
        await menu.click({ timeout: 5000 });
        await page.waitForTimeout(400);
        await menu.click({ timeout: 5000 });
        await page.waitForTimeout(500);
        (await state()) === "false"
          ? pass()
          : bad(route, size, "menu", "phone menu", "its own button did not close it");
      } catch (e) {
        bad(
          route,
          size,
          "menu",
          "phone menu",
          "could not be pressed: " + String(e).split("\n")[0].slice(0, 100)
        );
      }
      await load(page, route);
    } else if (!/auth|onboarding|reserve|billing/.test(route)) {
      bad(route, size, "menu", "phone menu", "no menu button found in the top bar");
    }
  }

  // ---- keyboard: top bar order, visible stops with a ring, then the first form in reading order
  await page.evaluate(() => {
    scrollTo(0, 0);
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
  });
  const stops = [];
  for (let t = 0; t < 45; t++) {
    await page.keyboard.press("Tab");
    const s = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || a === document.body) return null;
      const r = a.getBoundingClientRect();
      const cs = getComputedStyle(a);
      // where it sits in its content, not on screen: a strip that scrolled to show it does not move it
      let sx = scrollX;
      let sy = scrollY;
      for (let e = a.parentElement; e; e = e.parentElement) {
        sx += e.scrollLeft;
        sy += e.scrollTop;
      }
      const ring =
        (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) ||
        (cs.boxShadow && cs.boxShadow !== "none");
      const inner = a.closest("label, .cf-pill, .rs-pill, .co-row, .ob-opts, .k-field");
      const wrapRing = inner
        ? getComputedStyle(inner).outlineStyle !== "none" ||
          getComputedStyle(inner).boxShadow !== "none"
        : false;
      return {
        label: (
          a.innerText ||
          a.getAttribute("aria-label") ||
          a.getAttribute("name") ||
          a.getAttribute("placeholder") ||
          a.tagName
        )
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 40),
        tag: a.tagName.toLowerCase(),
        header: !!a.closest("header, .hd"),
        form: !!a.closest("form"),
        x: Math.round(r.x + sx),
        y: Math.round(r.y + sy),
        w: Math.round(r.width),
        h: Math.round(r.height),
        onScreen: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
        ring: ring || wrapRing,
        key: a.outerHTML.slice(0, 80),
      };
    });
    if (!s) continue;
    if (stops.length && stops[0].key === s.key) break; // came round again
    stops.push(s);
  }
  for (const s of stops) {
    if (s.w === 0 || s.h === 0 || !s.onScreen)
      bad(
        route,
        size,
        "keyboard",
        `"${s.label}" (${s.tag})`,
        "focus lands on something that cannot be seen"
      );
    else if (!s.ring) bad(route, size, "keyboard", `"${s.label}" (${s.tag})`, "no focus ring");
    else pass();
  }
  const headerStops = stops.filter((s) => s.header);
  const headerDom = await page.evaluate(() => {
    const isVis = window.__kpVisible;
    const h = document.querySelector("header, .hd");
    return h
      ? [
          ...h.querySelectorAll(
            "a[href],button,input,select,textarea,[tabindex]:not([tabindex='-1'])"
          ),
        ].filter(isVis).length
      : 0;
  });
  if (headerDom) {
    const leftToRight = headerStops.every(
      (s, i) => i === 0 || s.x >= headerStops[i - 1].x - 4 || s.y > headerStops[i - 1].y + 8
    );
    leftToRight
      ? pass()
      : bad(
          route,
          size,
          "keyboard",
          "top bar",
          "Tab order jumps back and forth: " + headerStops.map((s) => s.label).join(" → ")
        );
    headerStops.length >= Math.min(headerDom, 2)
      ? pass()
      : bad(
          route,
          size,
          "keyboard",
          "top bar",
          `only ${headerStops.length} of ${headerDom} controls reached by Tab`
        );
  }
  // reading order inside each column: a stop must sit below every earlier stop it shares a column with,
  // or beside it to the right on the same row. A row that wraps, or a move to the next column, is fine.
  const formStops = stops.filter((s) => s.form);
  const shares = (a, b) => a.x < b.x + b.w - 4 && b.x < a.x + a.w - 4;
  let formOk = true;
  for (let i = 1; i < formStops.length; i++) {
    const b = formStops[i];
    const a = formStops
      .slice(0, i)
      .find((e) => shares(e, b) && !(b.y > e.y + 4 || (Math.abs(b.y - e.y) <= 4 && b.x >= e.x)));
    if (a) {
      formOk = false;
      bad(
        route,
        size,
        "keyboard",
        "first form",
        `"${b.label}" comes after "${a.label}" in the same column but sits above it`
      );
    }
  }
  if (formStops.length > 1 && formOk) pass();

  // ---- buttons
  await load(page, route);
  const buttons = await tagButtons(page);
  const groups = new Map();
  for (const b of buttons) groups.set(b.group, [...(groups.get(b.group) ?? []), b.i]);
  const sampled = [];
  const keep = new Set();
  for (const [, list] of groups) {
    if (list.length < SAMPLE_FROM) list.forEach((i) => keep.add(i));
    else {
      [list[0], list[list.length >> 1], list[list.length - 1]].forEach((i) => keep.add(i));
      const first = buttons[list[0]].text;
      sampled.push(`${list.length} like "${first}" (3 pressed)`);
    }
  }
  let skipped = 0;
  for (const b of buttons) {
    if (!keep.has(b.i)) continue;
    if (late()) return false;
    if (b.submit || NEVER.test(b.text)) {
      skipped++;
      continue;
    }
    // disabled, or already the one chosen (a picked day, the first band): pressing it should change nothing
    if (b.disabled || b.on) {
      pass();
      continue;
    }
    try {
      const handle = page.locator(`[data-kp-ct="${b.i}"]`);
      if (!(await handle.count())) {
        // an earlier press took it away (a new day's times): not reached, not a failure
        skipped++;
        continue;
      }
      // bring it into view first, so the scroll that takes is not counted as the press's doing
      await handle.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      const before = await snap(page, b.i);
      await handle.click({ timeout: 5000 });
      await page.waitForTimeout(400);
      const after = await snap(page, b.i).catch(() => ({
        url: page.url(),
        dlg: 0,
        html: 0,
        y: 0,
        mode: "",
        own: "gone",
        open: 0,
        boxes: "",
      }));
      const changed =
        after.url !== before.url ||
        after.dlg !== before.dlg ||
        after.own !== before.own ||
        after.mode !== before.mode ||
        after.open !== before.open ||
        after.boxes !== before.boxes ||
        Math.abs(after.html - before.html) > 20 ||
        Math.abs(after.y - before.y) > 40;
      if (!changed)
        bad(
          route,
          size,
          "button",
          `"${b.text || "(no text)"}"`,
          "pressing it does nothing visible"
        );
      else pass();
      if (!b.text)
        bad(route, size, "button", "(no text)", "has no text or label for a screen reader");
      // a new address, a dialog or a new theme: start the next press from the page as it loads
      if (after.url !== before.url || after.dlg !== before.dlg || after.mode !== before.mode) {
        await load(page, route);
        await tagButtons(page);
      } else if (after.open !== before.open) await handle.click({ timeout: 3000 }).catch(() => {});
    } catch (e) {
      bad(
        route,
        size,
        "button",
        `"${b.text || "(no text)"}"`,
        "could not be pressed: " + String(e).split("\n")[0].slice(0, 100)
      );
      await load(page, route).catch(() => {});
      await tagButtons(page).catch(() => {});
    }
  }

  page.off("console", onConsole);
  page.off("pageerror", onPageError);
  page.off("requestfailed", onReqFail);
  page.off("response", onResponse);
  for (const e of [...new Set(errors)]) bad(route, size, "console", "error", e);
  for (const r of [...new Set(failedReq)]) bad(route, size, "request", "failed", r);
  if (!errors.length) pass();
  if (!failedReq.length) pass();
  return save(route, size, {
    landed,
    title: status,
    links: links.length,
    buttons: buttons.length,
    checked: [...keep].length - skipped,
    skipped,
    sampled,
    stops: stops.length,
  });
}

/** Saves the page's results and writes the report again from everything saved. */
function save(route, size, info) {
  cur.info = info;
  cur.seconds = Math.round((Date.now() - pageStarted) / 1000);
  fs.writeFileSync(path.join(STATE, slug(route, size)), JSON.stringify(cur, null, 1));
  writeReport();
  console.log(
    `${route} @${size}: ${info ? `${info.links} links, ${info.checked} of ${info.buttons} buttons checked, ${info.stops} Tab stops` : "did not load"}, ${cur.fail.length} failed, ${cur.seconds} s`
  );
  return true;
}

let pageStarted = Date.now();
let stoppedAt = null;
for (const size of SIZES) {
  const todo = PAGES.filter((route) => !fs.existsSync(path.join(STATE, slug(route, size))));
  if (!todo.length || stoppedAt) continue;
  const phone = size < 768;
  const ctx = await browser.newContext({
    viewport: { width: size, height: phone ? 844 : 900 },
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: "reduce",
  });
  await ctx.addCookies([{ name: "karman_replay_consent", value: "no", url: BASE }]);
  await ctx.addInitScript(installVisible);
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("karman-site-theme", "light");
    } catch {}
  });
  const page = await ctx.newPage();
  for (const route of todo) {
    pageStarted = Date.now();
    if (late() || !(await checkPage(ctx, page, route, size))) {
      stoppedAt = `${route} at ${size}`;
      break;
    }
  }
  await ctx.close();
}
await browser.close();
writeReport();
console.log(stoppedAt ? `\nStopped at the time limit, before ${stoppedAt}.` : "\nDone.");

// ---- the report, from every saved page
function writeReport() {
  const order = (r) => (ALL_PAGES.includes(r.route) ? ALL_PAGES.indexOf(r.route) : 999);
  const saved = fs
    .readdirSync(STATE)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(STATE, f), "utf8")))
    .sort((a, b) => b.size - a.size || order(a) - order(b) || a.route.localeCompare(b.route));
  const sizes = [...new Set([...SIZES, ...saved.map((r) => r.size)])].sort((a, b) => b - a);
  const missing = sizes.flatMap((size) =>
    ALL_PAGES.filter((route) => !saved.some((r) => r.route === route && r.size === size)).map(
      (route) => `${route} at ${size}`
    )
  );
  const passes = saved.reduce((n, r) => n + r.passes, 0);
  const fails = saved.flatMap((r) => r.fail);
  const esc = (x) => String(x).replace(/\|/g, "\\|").replace(/\n/g, " ");
  const rows = fails.map(
    (f) => `| ${esc(f.page)} | ${f.size} | ${f.kind} | ${esc(f.what)} | ${esc(f.detail)} |`
  );
  const pageRows = saved.map(({ route, size, info: p, seconds }) =>
    p
      ? `| ${esc(route)} | ${size} | ${esc(p.landed)} | ${p.links} | ${p.checked} of ${p.buttons}${p.sampled.length ? ` (sampled: ${esc(p.sampled.join("; "))})` : ""} | ${p.stops} | ${seconds} s |`
      : `| ${esc(route)} | ${size} | did not load | | | | ${seconds} s |`
  );
  const redirects = new Map(saved.flatMap((r) => Object.entries(r.redirects)));
  const external = [...new Set(saved.flatMap((r) => r.external))];
  const md = `# Public site click-through

Written ${new Date().toISOString()} against ${BASE}, signed out. Script: \`scripts/dev/site-click-through.mjs\`.
${saved.length} of ${ALL_PAGES.length * sizes.length} pages and widths done${missing.length ? `; not yet: ${missing.join(", ")}` : ""}.

**${passes} checks passed. ${fails.length} failed${fails.length ? ", listed below" : ""}.**

Not pressed, by design: buttons that send, pay or sign in with another company, and every submit button.
Long runs of one kind of button are sampled (first, middle, last), noted beside the page. Nothing was
filled in or sent. Clerk's 400s on localhost (live keys) are left out.

## Failures

${rows.length ? "| Page | Width | Kind | What | Detail |\n| --- | --- | --- | --- | --- |\n" + rows.join("\n") : "None."}

## Pages done

| Page | Width | Landed on | Links | Buttons checked | Tab stops | Time |
| --- | --- | --- | --- | --- | --- | --- |
${pageRows.join("\n")}

## Links that redirect (for reading, not failures)

${[...redirects].map(([from, to]) => `- \`${from}\` → \`${to}\``).join("\n") || "None."}

## Links to other sites (listed, not fetched)

${external.map((u) => `- ${u}`).join("\n") || "None."}
`;
  fs.writeFileSync(OUT, md);
}
