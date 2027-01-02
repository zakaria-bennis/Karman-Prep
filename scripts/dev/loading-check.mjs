// Does a page's loading frame stand where the page will stand? For every portal page and screen size it opens the
// frame alone (no script runs, so the page never replaces it), then the page itself, and compares where the name and
// the panels are. What it prints is what would be seen to jump; the measures are in
// src/components/portal-kit/loadingShapes.ts. On the seeded local copy only:
//
//   node scripts/dev/loading-check.mjs [--base http://127.0.0.1:3000] [--sizes 820x1180,1440x900] [--only tutor,parent/home]
//
// "person": a panel whose height is the person's own (a list, a calendar) may differ; its top and sides may not.
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const take = (name, fallback) => {
  const at = args.indexOf(name);
  return at < 0 ? fallback : args[at + 1];
};
const base = take("--base", "http://127.0.0.1:3000");
const sizes = take("--sizes", "820x1180,1180x820,1440x900,1920x1080")
  .split(",")
  .map((s) => s.split("x").map(Number));
const only = take("--only", "").split(",").filter(Boolean);
/** An iPad is held, a laptop is pointed at. */
const TOUCH = new Set([390, 507, 678, 744, 820, 1024, 1133, 1180, 1366]);

const student = (page) => `/dashboard/student?page=${page}`;
const PAGES = [
  ...["homework", "library", "mistakes", "progress", "rewards", "account"].map((p) => [
    "student",
    p,
    "dev_seed_student_pro",
    student(p),
  ]),
  ["private", "schedule", "dev_seed_student_private", student("schedule")],
  ["private", "chat", "dev_seed_student_private", student("chat")],
  ...["home", "progress", "schedule", "guarantee", "chat", "account"].map((p) => [
    "parent",
    p,
    "dev_seed_parent_maya",
    `/dashboard/parent?page=${p}`,
  ]),
  ...["today", "students", "schedule", "homework", "chat", "account"].map((p) => [
    "tutor",
    p,
    "dev_seed_tutor",
    `/tutor?page=${p}`,
  ]),
  ...["today", "people", "money", "cohorts", "bank", "leads", "settings"].map((p) => [
    "admin",
    p,
    "dev_seed_admin",
    p === "today" ? "/admin" : `/admin/${p}`,
  ]),
].filter(
  ([portal, page]) => !only.length || only.some((o) => o === portal || o === `${portal}/${page}`)
);

/** In the page: the name and every panel of glass that is not inside another, as [left, top, width, height]. */
function places() {
  const at = (el) => {
    const r = el.getBoundingClientRect();
    return [r.x, r.y + scrollY, r.width, r.height].map(Math.round);
  };
  const shown = (el) => {
    const s = getComputedStyle(el);
    return s.display !== "none" && s.visibility !== "hidden" && s.position !== "fixed";
  };
  // a frame is read beside the page it waits for, which has come by then and is hidden
  const wait = [...document.querySelectorAll("[data-wait-fade]")].find(
    (el) => el.getClientRects().length
  );
  const root = wait ? (wait.closest("main") ?? wait.parentElement) : document.querySelector("main");
  if (!root) return { name: null, panels: [] };
  const name = [...root.querySelectorAll("h1, [data-page-bar], span[data-wait-fade]")].find(
    (el) => shown(el) && el.getBoundingClientRect().width > 2
  );
  const bar = name?.closest("[data-page-bar]") ?? name;
  const top = bar ? bar.getBoundingClientRect().bottom + scrollY : 0;
  const panels = [];
  const walk = (el) => {
    for (const child of el.children) {
      if (child === bar || !shown(child)) continue;
      const s = getComputedStyle(child);
      const box = at(child);
      const glass = s.backdropFilter !== "none" || s.boxShadow !== "none";
      // what stands beside the name (a button, a search) is no panel
      if (glass && box[3] > 34 && box[2] > 100 && box[1] >= top - 2 && !child.contains(bar))
        panels.push(box);
      else if (!glass || child.contains(bar)) walk(child);
    }
  };
  walk(root);
  return { name: bar ? at(bar) : null, panels };
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
async function see([, , who, path], [width, height], frame) {
  const touch = TOUCH.has(width);
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    reducedMotion: "reduce",
    javaScriptEnabled: !frame,
  });
  await context.addCookies([{ name: "kp-dev-as", value: who, url: base }]);
  const page = await context.newPage();
  try {
    await page.goto(base + path, { waitUntil: frame ? "commit" : "load", timeout: 60_000 });
    if (frame)
      await page.waitForSelector("[data-wait-fade]", { state: "attached", timeout: 20_000 });
    else
      await page.waitForFunction(() => !document.querySelector("[data-wait-fade]"), null, {
        timeout: 20_000,
      });
    await page.waitForLoadState("load", { timeout: 20_000 });
    await page.waitForTimeout(frame ? 200 : 900);
    return await page.evaluate(places);
  } finally {
    await context.close();
  }
}

const jobs = PAGES.flatMap((page) => sizes.map((size) => ({ page, size })));
const near = (a, b, by = 3) => Math.abs(a - b) <= by;
const lines = [];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { page, size } = job;
      const say = `${page[0]}/${page[1]} ${size[0]}`;
      try {
        const [frame, real] = [await see(page, size, true), await see(page, size, false)];
        const out = [];
        if (frame.name && real.name && !frame.name.every((n, i) => near(n, real.name[i])))
          out.push(`name ${frame.name} > ${real.name}`);
        const foot = size[1];
        const seen = (all) => all.filter((p) => p[1] < foot);
        const [f, r] = [seen(frame.panels), seen(real.panels)];
        r.forEach((p) => {
          const q = f.find((o) => near(o[0], p[0]) && near(o[1], p[1]));
          if (!q || !near(q[2], p[2])) out.push(`no place for ${p}`);
          else if (!near(Math.min(q[1] + q[3], foot), Math.min(p[1] + p[3], foot), 6))
            out.push(`person ${q[3]} > ${p[3]} tall at ${p[0]},${p[1]}`);
        });
        f.forEach((q) => {
          if (!r.some((o) => near(o[0], q[0]) && near(o[1], q[1])))
            out.push(`nothing came at ${q}`);
        });
        lines.push(`${say}: ${out.join("; ") || "stands still"}`);
      } catch (error) {
        lines.push(`${say}: not measured (${String(error).split("\n")[0].slice(0, 80)})`);
      }
    }
  })
);
await browser.close();
console.log(lines.sort().join("\n"));
