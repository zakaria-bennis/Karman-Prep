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
// Usage (dev server running, signed out, launched mode):
//   node scripts/dev/site-click-through.mjs [--base http://localhost:3612] [--out CLICKS.md]
//                                          [--pages /a,/b] [--sizes 1440,390]
import { chromium } from "playwright";
import fs from "node:fs";

const arg = (k, d) => {
  const i = process.argv.indexOf("--" + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const BASE = arg("base", "http://localhost:3612").replace(/\/$/, "");
const OUT = arg("out", "CLICKS.md");
const SIZES = arg("sizes", "1440,390").split(",").map(Number);
const PAGES = arg(
  "pages",
  [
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
  ].join(",")
).split(",");

/** Buttons never pressed: they send, pay, or leave for another company's sign-in. */
const NEVER =
  /pay|buy|checkout|send|submit|book|reserve my|delete|sign out|remove|confirm|continue with|google|apple|microsoft|facebook|allow all|essentials only/i;
/** Console noise that is not the page's fault in local development. */
const NOISE =
  /Download the React DevTools|\[Fast Refresh\]|\[HMR\]|clerk.*development|favicon|hydrat|Failed to load resource/i; // (failed loads are listed once, as requests)

const results = { links: new Map(), pages: [] };
const fail = []; // { page, size, kind, what, detail }
let passes = 0;
const pass = () => passes++;
const bad = (page, size, kind, what, detail) => fail.push({ page, size, kind, what, detail });

const browser = await chromium.launch({
  headless: true,
  channel: process.env.PW_BUNDLED ? undefined : "chrome",
});

/** Where an address ends up: status and final address, following redirects; loops are reported. */
async function follow(ctx, href) {
  if (results.links.has(href)) return results.links.get(href);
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
  results.links.set(href, out);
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
  await page.waitForTimeout(1200);
}

/** Marks every visible button with its number (data-kp-ct), so a press finds the same one again. */
const tagButtons = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("button,[role=button],[role=tab],[role=switch],summary")]
      .filter(window.__kpVisible)
      .map((e, i) => {
        e.setAttribute("data-kp-ct", String(i));
        return {
          i,
          text: (e.innerText || e.getAttribute("aria-label") || e.title || "")
            .trim()
            .replace(/\s+/g, " ")
            .slice(0, 50),
          submit:
            (e.getAttribute("type") ||
              (e.tagName === "BUTTON" && e.closest("form") ? "submit" : "")) === "submit",
          disabled: e.disabled || e.getAttribute("aria-disabled") === "true",
        };
      })
  );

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
    };
  }, i);

async function checkPage(ctx, page, route, size) {
  const errors = [];
  const failedReq = [];
  const onConsole = (m) =>
    m.type() === "error" && !NOISE.test(m.text()) && errors.push(m.text().slice(0, 200));
  const onPageError = (e) => errors.push("uncaught: " + String(e).slice(0, 200));
  const onReqFail = (r) => {
    const why = r.failure()?.errorText ?? "";
    // a navigation or prefetch cut short by the next one is not a failure
    if (/ERR_ABORTED|NS_BINDING_ABORTED/.test(why)) return;
    failedReq.push(`${r.method()} ${r.url().replace(BASE, "")} ${why}`);
  };
  const onResponse = (r) => {
    if (r.status() >= 400 && !/favicon/.test(r.url()))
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
    return;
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
      results.external = (results.external ?? new Set()).add(l.href);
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
      (results.redirects ??= new Map()).set(target.replace(BASE, ""), final);
  }

  // ---- phone menu
  if (size < 768) {
    const menu = page.locator("header button[aria-expanded], .hd button[aria-expanded]").first();
    if (await menu.count()) {
      const state = () => menu.getAttribute("aria-expanded");
      try {
        await menu.click({ timeout: 5000 });
        await page.waitForTimeout(500);
        const opened = (await state()) === "true";
        const panelShows = await page.evaluate(() => {
          const isVis = window.__kpVisible;
          const b = document.querySelector(
            "header button[aria-expanded], .hd button[aria-expanded]"
          );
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
        x: Math.round(r.x),
        y: Math.round(r.y + scrollY),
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
  const formStops = stops.filter((s) => s.form);
  for (let i = 1; i < formStops.length; i++) {
    const a = formStops[i - 1],
      b = formStops[i];
    const ok = b.y > a.y + 4 || (Math.abs(b.y - a.y) <= 4 && b.x >= a.x);
    if (!ok)
      bad(
        route,
        size,
        "keyboard",
        "first form",
        `"${b.label}" comes after "${a.label}" but sits above or before it`
      );
  }
  if (formStops.length > 1) pass();

  // ---- buttons
  await load(page, route);
  const buttons = await tagButtons(page);
  let skipped = 0;
  for (const b of buttons) {
    if (b.submit || NEVER.test(b.text)) {
      skipped++;
      continue;
    }
    if (b.disabled) {
      pass();
      continue;
    }
    try {
      const before = await snap(page, b.i);
      const handle = page.locator(`[data-kp-ct="${b.i}"]`);
      await handle.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      const y0 = await page.evaluate(() => Math.round(scrollY));
      before.y = y0;
      await handle.click({ timeout: 5000 });
      await page.waitForTimeout(700);
      const after = await snap(page, b.i).catch(() => ({
        url: page.url(),
        dlg: 0,
        html: 0,
        y: 0,
        mode: "",
        own: "gone",
        open: 0,
      }));
      const changed =
        after.url !== before.url ||
        after.dlg !== before.dlg ||
        after.own !== before.own ||
        after.mode !== before.mode ||
        after.open !== before.open ||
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
      if (changed) {
        await load(page, route); // start the next press from the same page
        await tagButtons(page);
      }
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
  results.pages.push({
    route,
    size,
    landed,
    title: status,
    links: links.length,
    buttons: buttons.length,
    skipped,
    stops: stops.length,
  });
  console.log(
    `${route} @${size}: landed ${landed}, ${links.length} links, ${buttons.length} buttons (${skipped} not pressed), ${stops.length} Tab stops, failures so far ${fail.length}`
  );
}

const started = Date.now();
// --minutes N stops between pages once N minutes have passed and writes what it has, marked partial
const minutesAt = process.argv.indexOf("--minutes");
const deadline = minutesAt > 0 ? started + Number(process.argv[minutesAt + 1]) * 60_000 : Infinity;
let stoppedBefore = null;
for (const size of SIZES) {
  if (stoppedBefore) break;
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
  for (const route of PAGES) {
    if (Date.now() > deadline) {
      stoppedBefore = `${route} at ${size}`;
      break;
    }
    await checkPage(ctx, page, route, size);
  }
  await ctx.close();
}
await browser.close();

// ---- the report
const esc = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
const rows = fail.map(
  (f) => `| ${esc(f.page)} | ${f.size} | ${f.kind} | ${esc(f.what)} | ${esc(f.detail)} |`
);
const pageRows = results.pages.map(
  (p) =>
    `| ${esc(p.route)} | ${p.size} | ${esc(p.landed)} | ${p.links} | ${p.buttons} (${p.skipped} not pressed) | ${p.stops} |`
);
const redirects = [...(results.redirects ?? new Map())].map(
  ([from, to]) => `- \`${from}\` → \`${to}\``
);
const md = `# Public site click-through

Run ${new Date().toISOString()} against ${BASE}, in ${Math.round((Date.now() - started) / 1000)} seconds, signed out.
Widths: ${SIZES.join(" and ")}. Script: \`scripts/dev/site-click-through.mjs\`.

${stoppedBefore ? `**Partial run: stopped at the time limit, before ${stoppedBefore}.**\n\n` : ""}**${passes} checks passed. ${fail.length} failed${fail.length ? ", listed below" : ""}.**

Not pressed, by design: buttons that send, pay or sign in with another company, and every submit button.
Nothing was filled in or sent.

## Failures

${rows.length ? "| Page | Width | Kind | What | Detail |\n| --- | --- | --- | --- | --- |\n" + rows.join("\n") : "None."}

## Pages visited

| Page | Width | Landed on | Links | Buttons | Tab stops |
| --- | --- | --- | --- | --- | --- |
${pageRows.join("\n")}

## Links that redirect (for reading, not failures)

${redirects.length ? redirects.join("\n") : "None."}

## Links to other sites (listed, not fetched)

${[...(results.external ?? [])].map((u) => `- ${u}`).join("\n") || "None."}
`;
fs.writeFileSync(OUT, md);
console.log(`\n${passes} passed, ${fail.length} failed. Report: ${OUT}`);
