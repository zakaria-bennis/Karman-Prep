import { expect, test, type Page } from "@playwright/test";

// PR 577 (sweep W20): for a signed-in student, a Progress number with nothing real behind it yet
// (Questions answered, Pacing) is its trend alone across the page, with no pager. Time keeps its pane
// and pager, as the unchanged control. Pictures at a phone's width and a laptop's, night and day, go
// to portal-screens/ (the E2E workflow's `portal-screens` artifact) to be looked at full size. The
// account is the invented seed student (scripts/seed-dev.mjs); these pages show numbers and dates, no
// question text. Every picture is saved before anything is checked, and the checks are soft, so one
// failure never costs the other pictures.
//
// A second case (claude/progress-no-backfill): the same student with answers on one day only, today.
// Pacing is then one point, drawn as a dot, and Questions answered counts up from 0: phone at night
// and desktop by day, four more pictures.
//
// The seed student has answered nothing (no seed account has), and Progress then shows only where to
// start. So before the pictures, 40 answers to the seed's own invented fixture questions are written
// for them over the past ten days, and those rows (by their own ids) are taken away after.
// It writes only to CI's throwaway database: it runs only when CI is set AND the database's host is
// localhost or 127.0.0.1 (e2e.yml's local stack), so the live database, which a laptop reads, is never touched.

test.describe.configure({ retries: 0 });

const DB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const STUDENT = "dev_seed_student_mid";
const RUN = "e2e-progress-lone";
/** The seed's four invented fixture questions (scripts/seed-dev.mjs), and the skill they belong to. */
const FIXTURES = [1, 2, 3, 4].map((n) => `0de00000-0000-4000-8000-${String(n).padStart(12, "0")}`);
const SKILL = "m-solving-linear-equations";

async function rest(path: string, init: RequestInit) {
  const res = await fetch(`${DB}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: KEY!,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!res.ok) throw new Error(`${init.method} ${path}: ${res.status} ${await res.text()}`);
  return res;
}

/** Only CI's own local stack: CI set, both keys there, and the database on this machine. */
const LOCAL_CI = (() => {
  if (!process.env.CI || !DB || !KEY) return false;
  try {
    return ["localhost", "127.0.0.1"].includes(new URL(DB).hostname);
  } catch {
    return false;
  }
})();
/** The runs this test wrote, by id: the only rows it ever deletes. */
const made: string[] = [];

const clear = async () => {
  if (made.length === 0) return;
  await rest(`quiz_runs?id=in.(${made.join(",")})`, { method: "DELETE" });
  made.length = 0;
};

/** When today began in Central time, the day the portal counts by. */
function centralMidnight() {
  const [h, m, s] = new Date()
    .toLocaleTimeString("en-GB", { timeZone: "America/Chicago" })
    .split(":")
    .map(Number);
  return Date.now() - ((h * 60 + m) * 60 + s) * 1000;
}

/** Writes a practice set of four answers on each day given (days ago; 0 is half an hour ago, or today's first minutes) and
 *  keeps the ids of what it wrote. Throws on any refusal, so a failed seed fails loudly. */
async function seed(daysAgo: number[]) {
  const stamp = Date.now();
  // four answers a run (the seed has four fixture questions, and a run answers each once), mixed
  // right and wrong, invented timings
  for (const [i, ago] of daysAgo.entries()) {
    const at = new Date(Date.now() - ago * 86_400_000);
    if (ago > 0) at.setUTCHours(16, 0, 0, 0);
    else at.setTime(Math.max(Date.now() - 30 * 60_000, centralMidnight()));
    // just after midnight the answers sit closer together, so "today" never begins yesterday
    const step = ago > 0 ? 60_000 : Math.min(60_000, (Date.now() - at.getTime()) / 6);
    const [run] = (await (
      await rest("quiz_runs", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          student_id: STUDENT,
          kind: "practice-set",
          run_key: `${RUN}-${stamp}-${i}`,
          form: {},
          snapshots: [{}],
          started_at: at.toISOString(),
          completed_at: new Date(at.getTime() + 5 * step).toISOString(),
        }),
      })
    ).json()) as { id: string }[];
    if (!run?.id) throw new Error("seed: no practice set was written");
    made.push(run.id);
    await rest("quiz_run_responses", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(
        FIXTURES.map((question_id, ordinal) => ({
          run_id: run.id,
          ordinal,
          section_key: "math",
          question_id,
          skill_id: SKILL,
          difficulty: 1,
          student_answer: "C",
          is_correct: (i + ordinal) % 3 !== 0,
          response_time_seconds: 50 + ((i * 7 + ordinal * 13) % 60),
          answered_at: new Date(at.getTime() + (ordinal + 1) * step).toISOString(),
        }))
      ),
    });
  }
}

const SIZES: [string, number, number][] = [
  ["phone", 390, 844],
  ["desktop", 1440, 900],
];
const STATS: [string, string, boolean][] = [
  ["questions", "Questions answered", true],
  ["pacing", "Pacing", true],
  ["time", "Time invested", false],
];

async function asSeedStudent(page: Page) {
  // the development header, sent to this server only (as calculator-smoke.spec.ts does)
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-dev-as": "dev_seed_student_mid" },
    })
  );
  // whatever opens over the portal first is answered the way a student would
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  await page.addLocatorHandler(
    page.getByRole("dialog", { name: "Today's challenge question" }),
    (d) => d.getByRole("button", { name: "Later" }).click()
  );
  // reads only: nothing this test does is saved
  await page.route("**/*", (r) =>
    ["GET", "HEAD"].includes(r.request().method()) ||
    r.request().headers()["next-action"] === undefined
      ? r.fallback()
      : r.abort()
  );
}

/** Opens a number's page on Progress, as a student would, and waits for it to settle. */
async function openStat(page: Page, name: string, look: string, w: number, h: number, at: string) {
  await page.setViewportSize({ width: w, height: h });
  // a new visit each time: the same address again is a reload, which opens the number left open
  // (backSteps.ts), and the page of numbers is then not there to start from
  await page.goto("about:blank");
  await page.goto(`/dashboard/student?page=progress&night=${look === "dark" ? 1 : 0}`);
  await page.addStyleTag({ content: "nextjs-portal { visibility: hidden !important; }" });
  // a phone shows Progress one page at a time (Score, Activity, Calendar): the numbers are on
  // Activity, as a student would open them. Wider screens show every page at once, but only
  // once React has measured the screen (useRail): until then the server's phone layout, pager
  // and all, is what is drawn (run 48336216983 pressed a desktop pager on its way out). So wait
  // for the page to be React's (the shell's mode on <html>, set by the same first effects),
  // then look again on every try: the number already on screen is success; otherwise press
  // Activity if it is there, briefly, so a button on its way out never holds the test.
  await expect(page.getByRole("heading", { name: "Progress", level: 1 }), at).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.locator("html"), at).toHaveAttribute("data-kp-mode", look, {
    timeout: 30_000,
  });
  const activity = page
    .getByRole("group", { name: "Page" })
    .getByRole("button", { name: "Activity", exact: true });
  const open = page.getByRole("button", { name: new RegExp(`^${name}`) }).first();
  await expect(async () => {
    if (await open.isVisible()) return;
    if (await activity.isVisible()) await activity.click({ timeout: 1000 });
    await expect(open).toBeVisible({ timeout: 1000 });
  }, at).toPass({ timeout: 30_000 });
  await expect(open, at).toBeVisible({ timeout: 60_000 });
  await open.click();
  const trend = page.getByRole("region", { name, exact: true }).first();
  await expect(trend, at).toBeVisible({ timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1200);
  return trend;
}

test.describe("ten days of answers", () => {
  test.beforeAll(async () => {
    test.skip(!LOCAL_CI, "writes answers: CI's throwaway local database only");
    await seed([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });
  test.afterAll(async () => {
    if (LOCAL_CI) await clear();
  });

  test("Progress numbers with nothing real behind them: the trend alone, night and day", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await asSeedStudent(page);
    for (const look of ["dark", "light"] as const)
      for (const [size, w, h] of SIZES)
        for (const [slug, name, alone] of STATS) {
          const at = `${name}, ${look}, ${size}`;
          const trend = await openStat(page, name, look, w, h, at);
          await page.screenshot({
            path: `portal-screens/progress-stat-${slug}-${look}-${size}.png`,
            fullPage: true,
          });

          const sideways = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth
          );
          expect.soft(sideways, `${at}: no sideways scroll`).toBeLessThanOrEqual(0);
          const pager = page.getByRole("group", { name: "Page" });
          if (alone) {
            await expect.soft(pager, `${at}: no pager`).toHaveCount(0);
            const share = await trend.evaluate((el) => {
              const column = el.closest("[data-single]") as HTMLElement;
              const pad = getComputedStyle(column);
              const inner =
                column.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight);
              return el.getBoundingClientRect().width / inner;
            });
            expect.soft(share, `${at}: the trend spans the column`).toBeGreaterThanOrEqual(0.9);
          } else if (size === "phone") {
            await expect.soft(pager, `${at}: the control keeps its pager`).toHaveCount(1);
          }
        }
  });
});

test.describe("one day of answers", () => {
  test.beforeAll(async () => {
    test.skip(!LOCAL_CI, "writes answers: CI's throwaway local database only");
    await seed([0]);
  });
  test.afterAll(async () => {
    if (LOCAL_CI) await clear();
  });

  test("a single day: Pacing is one dot, Questions answered counts up from 0", async ({ page }) => {
    test.setTimeout(180_000);
    await asSeedStudent(page);
    const CASES: [string, string, "dark" | "light", string, number, number][] = [
      ["pacing", "Pacing", "dark", "phone", 390, 844],
      ["questions", "Questions answered", "dark", "phone", 390, 844],
      ["pacing", "Pacing", "light", "desktop", 1440, 900],
      ["questions", "Questions answered", "light", "desktop", 1440, 900],
    ];
    for (const [slug, name, look, size, w, h] of CASES) {
      const at = `one day, ${name}, ${look}, ${size}`;
      const trend = await openStat(page, name, look, w, h, at);
      await page.screenshot({
        path: `portal-screens/progress-oneday-${slug}-${look}-${size}.png`,
        fullPage: true,
      });
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect.soft(sideways, `${at}: no sideways scroll`).toBeLessThanOrEqual(0);
      if (slug === "pacing")
        await expect.soft(trend.locator("circle[data-only]"), `${at}: one dot`).toHaveCount(1);
    }
  });
});
