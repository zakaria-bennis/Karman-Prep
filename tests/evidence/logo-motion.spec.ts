// Evidence for the logo in motion (logo-motion-evidence.yml): the home page's intro and the loading logo,
// filmed on the real pages in real time, with frame timing read from the page and the flight's landing
// measured against the header's own logo at six widths. Run on this branch ("after") and on the branch it
// goes into ("before", the earlier intro and the plain placeholder shapes) so the two can be compared.
//
// As in portal-landscape.spec.ts, WebGL is drawn in software (SwiftShader) on a runner with no graphics
// card, and recording a video costs the runner frames too: the frame counts are a floor, not a phone.
// Every film and number is saved before anything is checked, and the checks are soft.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";

test.describe.configure({ retries: 0, mode: "serial" });

const OUT = "logo-motion-evidence";
mkdirSync(`${OUT}/tmp`, { recursive: true });
const results: Record<string, unknown> = {};
const save = () => writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));

type Scheme = "light" | "dark";
interface Film {
  name: string;
  w: number;
  h: number;
  scheme: Scheme;
  /** CPU slowed this many times (Chrome DevTools' throttling). */
  cpu?: number;
  /** Every script chunk of the page held back this long: the valley is not drawn, the boot runs alone. */
  holdMs?: number;
  /** Press Skip this long after the page starts. */
  skipAt?: number;
  secs?: number;
  video?: boolean;
  /** Save every screencast frame, to step through the hand-off. */
  frames?: boolean;
}

/** In the page from its first line: every animation frame's time, the intro's classes as they change,
 *  and at the landing the two logos' boxes and colours. */
function watch() {
  const w = window as unknown as Record<string, unknown>;
  const t: number[] = [];
  const go = (n: number) => {
    t.push(n);
    if (n < 9000) requestAnimationFrame(go);
  };
  requestAnimationFrame(go);
  const marks: [string, number][] = [];
  let landing: unknown = null;
  const seen = new Set<string>();
  new MutationObserver(() => {
    for (const c of document.documentElement.classList) {
      if (seen.has(c)) continue;
      seen.add(c);
      marks.push([c, performance.now()]);
      if (c === "intro-landed") {
        const box = (el: Element | null) => {
          const r = el?.getBoundingClientRect();
          return r && { x: r.left, y: r.top, w: r.width, h: r.height };
        };
        const ink = (el: Element | null) => el && getComputedStyle(el).getPropertyValue("--kl-ink");
        const fly = document.querySelector("#ki-fly svg");
        const head = document.querySelector("#ks .hd .mark .k-logo");
        landing = { fly: box(fly), head: box(head), flyInk: ink(fly), headInk: ink(head) };
      }
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  w.__kp = {
    t,
    marks,
    get landing() {
      return landing;
    },
  };
}

function frameStats(t: number[], from: number, to: number) {
  const d: number[] = [];
  for (let i = 1; i < t.length; i++) if (t[i] >= from && t[i] < to) d.push(t[i] - t[i - 1]);
  const long = d.filter((x) => x > 25).length;
  return {
    frames: d.length,
    fps: Math.round(d.length / ((to - from) / 1000)),
    over25ms: long,
    worstMs: Math.round(Math.max(0, ...d)),
  };
}

async function warm(browser: Browser) {
  // the dev server compiles the page and its chunks on the first visit; that visit is not filmed
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto("/", { waitUntil: "load", timeout: 120_000 });
  await p
    .waitForFunction(() => document.getElementById("ks")?.dataset.valley === "ready", null, {
      timeout: 60_000,
    })
    .catch(() => {});
  await ctx.close();
}

async function film(browser: Browser, f: Film) {
  const phone = f.w < 600;
  const video = f.video !== false;
  const ctx = await browser.newContext({
    viewport: { width: f.w, height: f.h },
    deviceScaleFactor: 1,
    colorScheme: f.scheme,
    isMobile: phone,
    hasTouch: phone,
    ...(video ? { recordVideo: { dir: `${OUT}/tmp`, size: { width: f.w, height: f.h } } } : {}),
  });
  await ctx.addInitScript(watch);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  if (f.cpu) await cdp.send("Emulation.setCPUThrottlingRate", { rate: f.cpu });
  if (f.holdMs) {
    const hold = f.holdMs;
    await page.route(/\/_next\/static\/chunks\//, async (r) => {
      await new Promise((x) => setTimeout(x, hold));
      await r.continue().catch(() => {});
    });
  }
  const shots: { at: number; data: string }[] = [];
  if (f.frames) {
    cdp.on("Page.screencastFrame", (s) => {
      shots.push({ at: s.metadata.timestamp ?? 0, data: s.data });
      cdp.send("Page.screencastFrameAck", { sessionId: s.sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 85, everyNthFrame: 1 });
  }
  const start = Date.now();
  await page.goto("/", { waitUntil: "commit", timeout: 120_000 });
  if (f.skipAt) {
    await page.waitForTimeout(f.skipAt);
    await page
      .locator("[data-intro] button")
      .click({ timeout: 2000 })
      .catch(() => {});
  }
  await page.waitForTimeout(Math.max(0, (f.secs ?? 7) * 1000 - (Date.now() - start)));
  const got = (await page.evaluate(() => {
    const k = (
      window as unknown as { __kp: { t: number[]; marks: [string, number][]; landing: unknown } }
    ).__kp;
    return { t: k.t, marks: k.marks, landing: k.landing };
  })) as { t: number[]; marks: [string, number][]; landing: unknown };
  const on = got.marks.find(([c]) => c === "intro-on")?.[1] ?? got.t[0] ?? 0;
  const at = (c: string) => got.marks.find(([m]) => m === c)?.[1];
  const out = at("intro-out");
  results[f.name] = {
    ...f,
    marks: Object.fromEntries(got.marks.map(([c, ms]) => [c, Math.round(ms - on)])),
    landing: got.landing,
    falling: frameStats(got.t, on, on + 1500),
    landed: frameStats(got.t, on + 1500, out ?? on + 2370),
    flight: out ? frameStats(got.t, out, out + 900) : null,
    after: out ? frameStats(got.t, out + 900, out + 2500) : null,
  };
  save();
  if (f.frames) {
    await cdp.send("Page.stopScreencast").catch(() => {});
    const dir = `${OUT}/${f.name}-frames`;
    mkdirSync(dir, { recursive: true });
    const t0 = shots[0]?.at ?? 0;
    shots.forEach((s, i) =>
      writeFileSync(
        `${dir}/${String(i).padStart(4, "0")}-${Math.round((s.at - t0) * 1000)}ms.jpg`,
        Buffer.from(s.data, "base64")
      )
    );
  }
  const v = video ? page.video() : null;
  await ctx.close();
  if (v) renameSync(await v.path(), `${OUT}/${f.name}.webm`);
  return results[f.name] as { landing: Landing | null };
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Landing {
  fly: Box | null;
  head: Box | null;
  flyInk: string | null;
  headInk: string | null;
}

/** Whether this side has the logo intro at all (the "before" side has the earlier intro). */
async function hasLogoIntro(page: Page) {
  return (await page.locator("#ki-fly").count()) > 0;
}

test("the home intro, filmed", async ({ browser }) => {
  test.setTimeout(15 * 60_000);
  await warm(browser);
  const films: Film[] = [
    { name: "intro-phone-light", w: 390, h: 844, scheme: "light" },
    { name: "intro-phone-dark", w: 390, h: 844, scheme: "dark" },
    { name: "intro-desk-light", w: 1280, h: 800, scheme: "light", frames: true },
    { name: "intro-desk-dark", w: 1280, h: 800, scheme: "dark" },
    { name: "intro-phone-light-cpu4x", w: 390, h: 844, scheme: "light", cpu: 4, secs: 9 },
    { name: "intro-desk-light-cpu4x", w: 1280, h: 800, scheme: "light", cpu: 4, secs: 9 },
    {
      name: "intro-desk-light-valley-held",
      w: 1280,
      h: 800,
      scheme: "light",
      holdMs: 5000,
      secs: 10,
    },
    { name: "intro-phone-dark-skip", w: 390, h: 844, scheme: "dark", skipAt: 1200, secs: 4 },
    {
      name: "intro-desk-light-skip-in-flight",
      w: 1280,
      h: 800,
      scheme: "light",
      skipAt: 2600,
      secs: 5,
    },
  ];
  for (const f of films) await film(browser, f);
});

test("the flight lands exactly on the header's logo at every width", async ({ browser, page }) => {
  test.setTimeout(10 * 60_000);
  await page.goto("/", { waitUntil: "commit" });
  test.skip(!(await hasLogoIntro(page)), "this side has no logo intro");
  const widths = [
    [320, 640],
    [390, 844],
    [820, 1180],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ] as const;
  for (const scheme of ["light", "dark"] as const) {
    for (const [w, h] of widths) {
      const r = await film(browser, {
        name: `land-${w}-${scheme}`,
        w,
        h,
        scheme,
        video: false,
        secs: 5,
      });
      const l = r.landing;
      expect.soft(l?.fly, `${w} ${scheme}: the flight landed`).toBeTruthy();
      if (!l?.fly || !l.head) continue;
      for (const k of ["x", "y", "w", "h"] as const)
        expect.soft(Math.abs(l.fly[k] - l.head[k]), `${w} ${scheme} ${k}`).toBeLessThan(0.5);
      expect.soft(l.flyInk?.trim(), `${w} ${scheme} colour`).toBe(l.headInk?.trim());
    }
  }
});

test("the intro does not play under reduced motion", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const p = await ctx.newPage();
  await p.goto("/", { waitUntil: "domcontentloaded" });
  results["reduced-motion-intro"] = await p.evaluate(() => document.documentElement.className);
  save();
  expect
    .soft(await p.evaluate(() => document.documentElement.classList.contains("intro-on")))
    .toBe(false);
  await ctx.close();
});

/** The admin portal, then a page of it whose answer is held back: its loading screen shows meanwhile. */
async function slowLoad(browser: Browser, name: string, scheme: Scheme, reduce = false) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    colorScheme: scheme,
    reducedMotion: reduce ? "reduce" : "no-preference",
    recordVideo: { dir: `${OUT}/tmp`, size: { width: 1280, height: 800 } },
  });
  await ctx.addInitScript((m) => localStorage.setItem("karman-portal-mode", m), scheme);
  const page = await ctx.newPage();
  await page.goto("/admin", { waitUntil: "load", timeout: 120_000 });
  await page.waitForTimeout(2500);
  await page.route(
    (u) => u.searchParams.has("_rsc"),
    async (r) => {
      await new Promise((x) => setTimeout(x, 4000));
      await r.continue().catch(() => {});
    }
  );
  await page.locator('a[href="/admin/people"]:visible').first().click();
  // quick: nothing yet; then the jumping logo; then the page
  await page.waitForTimeout(300);
  const early = await page.evaluate(() => {
    const s = document.querySelector('[role="status"][aria-label="Loading"]');
    return s ? getComputedStyle(s).opacity : null;
  });
  await page.waitForTimeout(1500);
  const late = await page.evaluate(() => {
    const s = document.querySelector('[role="status"][aria-label="Loading"]');
    const moving = s
      ? [...s.querySelectorAll("[data-part]")].filter((p) => p.getAnimations().length > 0).length
      : null;
    return {
      opacity: s ? getComputedStyle(s).opacity : null,
      moving,
      logo: !!s?.querySelector(".k-logo"),
    };
  });
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.waitForTimeout(4000);
  results[name] = { early, late };
  save();
  const v = page.video();
  await ctx.close();
  if (v) renameSync(await v.path(), `${OUT}/${name}.webm`);
  return { early, late };
}

test("the loading logo, on a slow load", async ({ browser }) => {
  test.setTimeout(6 * 60_000);
  const light = await slowLoad(browser, "loading-admin-light", "light");
  await slowLoad(browser, "loading-admin-dark", "dark");
  const still = await slowLoad(browser, "loading-admin-reduced-motion", "light", true);
  // the "before" side has the placeholder shapes alone
  if (light.late.logo) {
    expect.soft(Number(light.early ?? 0), "hidden in the first moment").toBeLessThan(0.05);
    expect.soft(Number(light.late.opacity), "there after 0.7 s").toBeGreaterThan(0.95);
    expect.soft(light.late.moving, "the letters jump").toBeGreaterThan(0);
    expect.soft(still.late.moving, "reduced motion: it stands still").toBe(0);
  }
});
