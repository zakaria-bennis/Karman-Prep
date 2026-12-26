// walk.mjs <visitor|student|others> OUT   Looks at every screen, plays a set, then presses every button.
// Pictures: OUT/shots/<kind>__<screen>__<n>.jpg. What went wrong: OUT/log.json (one row a screen) and OUT/buttons.json.
import { chromium, webkit, devices } from "@playwright/test";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { people, visitorPages } from "./lists.mjs";

const [who = "visitor", OUT = "out"] = process.argv.slice(2);
const BASE = "http://localhost:3000";
const visitor = who === "visitor";
mkdirSync(`${OUT}/shots`, { recursive: true });
const log = [], buttons = [], played = [];
const save = () => {
  writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
  writeFileSync(`${OUT}/buttons.json`, JSON.stringify(buttons, null, 1));
  writeFileSync(`${OUT}/played.json`, JSON.stringify(played, null, 1));
};
const say = (s) => (console.log(s), appendFileSync(`${OUT}/walk.log`, s + "\n"));

const LAPTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices["iPhone 15 Pro"].userAgent };
const IPAD = { viewport: { width: 820, height: 1180 }, hasTouch: true };
/** full: every screenful is photographed; otherwise the first only. Faults are looked for on all of it, always. */
const KINDS = {
  "laptop-day": { ...LAPTOP, look: "light", full: true },
  "phone-day": { ...PHONE, look: "light", full: true },
  "laptop-night": { ...LAPTOP, look: "dark" },
  "phone-night": { ...PHONE, look: "dark" },
  "ipad-day": { ...IPAD, look: "light" },
  "ipad-side-night": { viewport: { width: 1180, height: 820 }, hasTouch: true, look: "dark" },
  "phone-large-text": { ...PHONE, look: "light", big: true },
  "phone-still": { ...PHONE, look: "light", still: true },
  ...(visitor ? { "safari-phone-day": { ...PHONE, look: "light", safari: true } } : {}),
};
const GL = { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] };
// A browser that died is opened again, so one crash costs one screen and not all that follow.
const live = {};
async function browser(which) {
  const b = live[which];
  if (b && !(await b).isConnected()) { if (live[which] === b) live[which] = undefined; return browser(which); }
  return (live[which] ??= which === "safari" ? webkit.launch() : chromium.launch(GL));
}
const END = Date.now() + Number(process.env.WALK_MINUTES ?? 70) * 60_000;
let left = 0;

async function open(kind, person, { gl = true, seen = true } = {}) {
  const { look, big, still, safari: apple, full: _full, ...opts } = KINDS[kind];
  const context = await (await browser(apple ? "safari" : "chrome")).newContext({ ...opts, colorScheme: look, reducedMotion: still ? "reduce" : "no-preference", baseURL: BASE });
  if (seen) await context.addCookies([{ name: "karman_replay_consent", value: "no", url: BASE }]);
  if (person) await context.addCookies([{ name: "kp-dev-as", value: person, url: BASE }]);
  await context.addInitScript(({ look, big, gl, seen }) => {
    if (top !== self) return; // not inside Stripe's frames
    try {
      localStorage.setItem("karman-portal-mode", look);
      if (seen) localStorage.setItem("kp:tour-done", "1");
      sessionStorage.setItem("karman:valley-soft", "1");
    } catch {}
    if (gl) window.kpPlaceInTests = true;
    // These machines draw the landscape without a graphics card, a second or more a frame. After its first six seconds
    // it draws one frame every three seconds, and one after each scroll: the same picture, for a fraction of the time.
    let frame = 0, last = 0, ok = -1; const born = new WeakMap(); const raf = window.requestAnimationFrame.bind(window);
    const tick = () => { frame++; raf(tick); }; raf(tick);
    addEventListener("scroll", () => (last = 0), { passive: true, capture: true });
    const may = (gl) => {
      const now = performance.now(); if (!born.has(gl)) born.set(gl, now);
      if (now - born.get(gl) < 6000 || ok === frame) return true;
      if (now - last < 3000) return false;
      last = now; ok = frame; return true;
    };
    for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if (C)
      for (const f of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced", "drawRangeElements", "clear", "blitFramebuffer"]) {
        const was = C.prototype[f]; if (was) C.prototype[f] = function (...a) { if (may(this)) return was.apply(this, a); };
      }
    addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "nextjs-portal{display:none!important}" + (big ? "html{font-size:130%!important}" : "");
      document.head.append(s);
    });
  }, { look, big, gl, seen });
  const page = await context.newPage();
  const faults = { errors: [], bad: [], outside: [] };
  page.on("pageerror", (e) => /Clerk|clerk/.test(e.message) || faults.errors.push(e.message.split("\n")[0].slice(0, 200)));
  page.on("console", (m) => m.type() === "error" && !/clerk|Failed to load resource|favicon|ERR_NAME_NOT_RESOLVED/i.test(m.text()) && faults.errors.push(`console: ${m.text().split("\n")[0].slice(0, 200)}`));
  page.on("response", (r) => { const u = new URL(r.url()); if (u.origin === BASE && r.status() >= 400) faults.bad.push(`${r.status()} ${r.request().method()} ${u.pathname}`); });
  page.on("request", (r) => { const h = new URL(r.url()).hostname; if (/karmanprep\.com|supabase\.co$|stripe\.com/.test(h) && !/placeholder/.test(h)) faults.outside.push(h); });
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  page.setDefaultTimeout(8000);
  return { page, context, faults, look };
}
/** Windows the portal shows once, answered as a student would. */
async function clear(page) {
  for (let i = 0; i < 4; i++) {
    const b = page.locator('[role="dialog"], [role="alertdialog"]').getByRole("button", { name: /^(Later|Not now|Skip|Decline|Let's go|Got it)$/ }).first();
    if (!(await b.isVisible().catch(() => false))) return;
    await b.click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(500);
  }
}
async function arrive(page, at, look, first = false) {
  const res = await page.goto(at, { waitUntil: "load", timeout: 120_000 });
  await page.evaluate((m) => { const ks = document.getElementById("ks"); if (ks) ks.dataset.mode = m; }, look).catch(() => {});
  await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 4000))])).catch(() => {});
  await page.waitForTimeout(visitor ? (at === "/" ? 5000 : 1200) : 2200);
  if (!first) await clear(page);
  return res;
}
/** What a person would call wrong, measured on the page as it stands. */
const measure = () => {
  const text = document.body.innerText;
  const shown = (el) => el.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true;
  return {
    title: document.title,
    sideways: document.documentElement.scrollWidth - innerWidth,
    words: [...new Set(text.match(/[^\n]{0,40}(didn.t load|couldn.t load|something went wrong|could not be|application error|undefined|\bNaN\b|\[object|\\frac|\\\(|lorem ipsum)[^\n]{0,40}/gi) ?? [])].slice(0, 6),
    pictures: [...document.images].filter((i) => i.complete && !i.naturalWidth && i.currentSrc && shown(i)).map((i) => i.currentSrc.split("?")[0].slice(-80)).slice(0, 5),
    controls: [...document.querySelectorAll("a[href],button")].filter(shown).length,
    letters: text.replace(/\s+/g, "").length,
  };
};
async function look(kind, name, at, person, opts = {}, again = false) {
  const t = Date.now(), row = { kind, name, at, person };
  let page, context, faults, mode;
  try {
    ({ page, context, faults, look: mode } = await open(kind, person, opts));
    const res = await arrive(page, at, mode, opts.seen === false);
    row.status = res?.status();
    row.landed = new URL(page.url()).pathname;
    const shot = (n) => page.screenshot({ path: `${OUT}/shots/${kind}__${name}__${String(n).padStart(2, "0")}.jpg`, type: "jpeg", quality: 78, scale: "css", timeout: 30_000 }).catch((e) => (row.noPicture = e.message.split("\n")[0]));
    await shot(0);
    const step = Math.round(page.viewportSize().height * 0.85);
    for (let n = 1; n < 14; n++) {
      const more = await page.evaluate((y) => { const was = scrollY; scrollBy({ top: y, behavior: "instant" }); return scrollY > was + 4; }, step);
      if (!more) break;
      await page.waitForTimeout(KINDS[kind].full ? 700 : 250);
      if (KINDS[kind].full) await shot(n);
    }
    Object.assign(row, await page.evaluate(measure));
  } catch (e) { row.failed = e.message.split("\n")[0].slice(0, 200); }
  Object.assign(row, { errors: [...new Set(faults?.errors)].slice(0, 6), bad: [...new Set(faults?.bad)].slice(0, 8), outside: [...new Set(faults?.outside)] });
  if (row.failed && !again) { say(`${kind} ${name} once more: ${row.failed}`); await context?.close().catch(() => {}); return look(kind, name, at, person, opts, true); }
  log.push(row);
  say(`${Math.round((Date.now() - t) / 1000)}s ${kind} ${name} ${row.status ?? "-"} ${row.failed ?? ""} ${row.errors.join(" | ")} ${row.bad.join(" | ")}`);
  await context?.close().catch(() => {});
}
async function pool(jobs, n, until = END) {
  const queue = [...jobs];
  await Promise.all(Array.from({ length: n }, async () => { for (let j = queue.shift(); j; j = queue.shift()) { if (Date.now() > until) { left += queue.length + 1; queue.length = 0; break; } await j().catch((e) => say(`job: ${e.message.split("\n")[0]}`)); save(); } }));
}

/** Presses every button and link of a screen, one at a time, each on a freshly opened page when the last one changed it. */
async function press(kind, name, at, person, pressed) {
  let { page, context, faults, look: mode } = await open(kind, person, { gl: false });
  const list = () => page.evaluate(() => {
    const out = [];
    document.querySelectorAll('a[href], button, summary, [role="tab"], [role="button"], [role="switch"], select').forEach((el) => {
      if (!el.checkVisibility?.({ visibilityProperty: true, opacityProperty: true })) return;
      const r = el.getBoundingClientRect();
      if (r.width < 3 || r.height < 3 || el.closest("nextjs-portal, [inert], [aria-hidden='true']")) return;
      el.dataset.walk = String(out.length);
      const label = (el.getAttribute("aria-label") || el.innerText || el.title || el.tagName).trim().replace(/\s+/g, " ").slice(0, 70);
      out.push({ label, tag: el.tagName, href: el.getAttribute("href"), blank: el.target === "_blank", off: el.disabled || el.getAttribute("aria-disabled") === "true", on: el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-selected") === "true" || !!el.getAttribute("aria-current") });
    });
    return out;
  });
  try {
    await arrive(page, at, mode);
    const all = await list();
    for (let i = 0; i < Math.min(all.length, 80); i++) {
      const c = all[i];
      const key = `${person ?? ""}|${c.tag}|${c.label}|${c.href ?? ""}`;
      const row = { kind, name, at, person, ...c };
      if (c.off || c.tag === "SELECT") continue;
      if (pressed.has(key)) continue;
      pressed.add(key);
      if (/sign out|log out|delete (my )?account/i.test(c.label)) { buttons.push({ ...row, did: "left alone" }); continue; }
      if (c.href && /^(https?:|mailto:|tel:|sms:)/.test(c.href) && !c.href.startsWith("https://karmanprep.com")) { buttons.push({ ...row, did: "outside link" }); continue; }
      if (page.isClosed()) ({ page, context, faults, look: mode } = await open(kind, person, { gl: false }));
      faults.errors.length = faults.bad.length = 0;
      try {
        const now = await list();
        const same = now[i]?.label === c.label && page.url() === new URL(at, BASE).href;
        if (!same) { await arrive(page, at, mode); const anew = await list(); if (anew[i]?.label !== c.label) { row.did = "gone when the page opened again"; buttons.push(row); continue; } }
        faults.errors.length = faults.bad.length = 0;
        await page.evaluate(() => { window.__n = 0; window.__o?.disconnect(); window.__o = new MutationObserver((m) => (window.__n += m.length)); window.__o.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true }); window.__y = scrollY; });
        const url = page.url(); let asked = 0; const count = () => asked++; page.on("request", count);
        const pop = context.waitForEvent("page", { timeout: 1500 }).catch(() => null);
        await page.locator(`[data-walk="${i}"]`).click({ timeout: 5000 });
        await page.waitForLoadState("load", { timeout: 60_000 }).catch(() => {});
        await page.waitForTimeout(700);
        const popup = c.blank ? await pop : null; await popup?.close().catch(() => {});
        page.off("request", count);
        const went = page.url() !== url;
        const n = went ? 1 : await page.evaluate(() => window.__n + (Math.abs(scrollY - window.__y) > 4 ? 1 : 0)).catch(() => 1);
        row.did = popup ? "new window" : went ? `went to ${page.url().replace(BASE, "")}` : n || asked ? "changed the page" : c.on ? "already chosen" : "NOTHING";
        const m = await page.evaluate(measure).catch(() => null);
        if (m?.words.length) row.words = m.words;
        if (m && m.sideways > 1) row.sideways = m.sideways;
      } catch (e) { row.did = `COULD NOT PRESS: ${(e.message.match(/intercepts pointer events|not visible|outside of the viewport|Timeout/) ?? [e.message.split("\n")[0]])[0].slice(0, 120)}`; const by = e.message.match(/<([^>]{0,120})>[^\n]*intercepts pointer events/); if (by) row.under = by[1]; }
      row.errors = [...new Set(faults.errors)].slice(0, 4); row.bad = [...new Set(faults.bad)].slice(0, 4);
      buttons.push(row);
    }
    say(`pressed ${kind} ${name}: ${all.length} controls`);
  } catch (e) { buttons.push({ kind, name, at, person, did: `STOPPED: ${e.message.split("\n")[0].slice(0, 160)}` }); }
  await context.close().catch(() => {});
}

/** A Math Endless run to its end (three misses), then the Mistake Log: the way answers are saved and read back. */
async function play(kind, person) {
  const { page, context, faults, look: mode } = await open(kind, person, { gl: false });
  const row = { kind, person, steps: [] };
  const step = async (name) => { row.steps.push(name); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/shots/${kind}__play-${row.steps.length}-${name}__00.jpg`, type: "jpeg", quality: 78, scale: "css" }).catch(() => {}); };
  const phone = kind.startsWith("phone"); const W = { timeout: 60_000 };
  try {
    await arrive(page, "/dashboard/student?page=library", mode);
    const math = page.getByRole("button", { name: "Full library, Math" }).or(page.locator("[data-ready]").getByRole("button", { name: /^Math/ })).first();
    await math.click(W); await page.waitForTimeout(1200);
    const practice = page.getByRole("button", { name: "Practice", exact: true });
    if (phone || (await practice.isVisible().catch(() => false))) await practice.first().click(W);
    await page.getByRole("button", { name: /^Endless/ }).first().click(W); await step("start");
    await page.getByRole("button", { name: /^Start endless/ }).first().click(W);
    for (let q = 1; q <= 12; q++) {
      const typed = page.locator("input[inputmode]").first(); const choice = page.getByRole("radio").first();
      await typed.or(choice).first().waitFor(W);
      if (q === 1) await step("question");
      if (await choice.isVisible().catch(() => false)) await choice.click(); else await typed.fill("1");
      await page.getByRole("button", { name: "Submit" }).click(W); await page.waitForTimeout(1200);
      if (q === 1) await step("answered");
      const end = page.getByRole("button", { name: /^Finish/ });
      if (await end.isVisible().catch(() => false)) { await end.click(); break; }
      await page.getByRole("button", { name: /^Next/ }).first().click(W);
    }
    await page.waitForTimeout(6000); await step("ending");
    await arrive(page, "/dashboard/student?page=mistakes", mode); await step("mistakes");
    row.mistakes = (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 300);
    row.done = true;
  } catch (e) { row.stopped = e.message.split("\n")[0].slice(0, 200); await step("stopped"); }
  Object.assign(row, { errors: [...new Set(faults.errors)], bad: [...new Set(faults.bad)] });
  played.push(row); say(`play ${kind}: ${row.done ? "to the end" : row.stopped}`);
  await context.close().catch(() => {});
}

// The country, state and college pages are one design with other words: all of them by day on laptop and phone, and
// three of them (one written from right to left) in every other way.
const alike = (at) => /^\/sat-(prep|scores)\/./.test(at) && !["/sat-prep/india", "/sat-prep/pakistan/ur", "/sat-scores/florida"].includes(at);
const slug = (at) => at.replace(/^\//, "").replace(/[/?=&#]+/g, "-") || "home";
let screens;
if (visitor) screens = (await visitorPages(BASE)).map((at) => ({ name: slug(at), at }));
else screens = people[who].flatMap(({ id, pages }) => pages.map((at) => ({ name: `${id.replace("dev_seed_", "")}-${slug(at.replace("/dashboard/student", ""))}`, at, person: id })));
writeFileSync(`${OUT}/screens.json`, JSON.stringify(screens, null, 1));
say(`${screens.length} screens`);
if (!visitor) for (const s of screens) await look("laptop-day", s.name, s.at, s.person); // one by one: the first visit compiles
await pool(Object.keys(KINDS).filter((k) => visitor || k !== "laptop-day").flatMap((k) => screens.filter((s) => !visitor || KINDS[k].full || !alike(s.at)).map((s) => () => look(k, s.name, s.at, s.person))), 3, Date.now() + (END - Date.now()) * Number(process.env.LOOK_SHARE ?? 0.65));
// the first visit of all: the cookie note, and a new student's welcome and tour
await pool(["laptop-day", "phone-day"].map((k) => () => look(k, "first-visit", visitor ? "/" : "/dashboard/student", who === "student" ? "dev_seed_student_fresh" : null, { seen: false })), 2);
if (who === "student") for (const k of ["laptop-day", "phone-day"]) await play(k, k === "laptop-day" ? "dev_seed_student_mid" : "dev_seed_student_stuck");
save();
// each button once a person and a size: the menu is the same on every screen
await pool(["laptop-day", "phone-day"].flatMap((k) => { const pressed = new Set(); return screens.map((s) => () => press(k, s.name, s.at, s.person, pressed)); }), 3);
save();
if (left) say(`OUT OF TIME: ${left} steps not done`);
writeFileSync(`${OUT}/left.txt`, String(left));
await Promise.race([Promise.all(Object.values(live).map(async (b) => (await b).close())).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
say("done"); process.exit(0);
