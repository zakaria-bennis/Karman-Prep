import { expect, test, type Page } from "@playwright/test";

// PR 577 (sweep W20): for a signed-in student, a Progress number with nothing real behind it yet
// (Questions answered, Pacing) is its trend alone across the page, with no pager. Time keeps its pane
// and pager, as the unchanged control. Pictures at a phone's width and a laptop's, night and day, go
// to portal-screens/ (the E2E workflow's `portal-screens` artifact) to be looked at full size. The
// account is the invented seed student (scripts/seed-dev.mjs); these pages show numbers and dates, no
// question text. Every picture is saved before anything is checked, and the checks are soft, so one
// failure never costs the other pictures.
//
// The seed student has answered nothing (no seed account has), and Progress then shows only where to
// start. So before the pictures, 40 answers to the seed's own invented fixture questions are written
// for them over the past ten days, and taken away after. Only on CI, whose database is a throwaway local stack (e2e.yml): a
// laptop's dev server reads the live database, so there the test is skipped.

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

const clear = () =>
  rest(`quiz_runs?student_id=eq.${STUDENT}&run_key=like.${RUN}-*`, { method: "DELETE" });

test.beforeAll(async () => {
  test.skip(!process.env.CI || !DB || !KEY, "writes answers: CI's throwaway database only");
  await clear();
  // a practice set on each of the last ten days, four answers each (the seed has four fixture
  // questions, and a run answers each once): 40 answers, mixed right and wrong, invented timings
  for (const [i, ago] of [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].entries()) {
    const at = new Date(Date.now() - ago * 86_400_000);
    at.setUTCHours(16, 0, 0, 0);
    const [run] = (await (
      await rest("quiz_runs", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          student_id: STUDENT,
          kind: "practice-set",
          run_key: `${RUN}-${i}`,
          form: {},
          snapshots: [{}],
          started_at: at.toISOString(),
          completed_at: new Date(at.getTime() + 10 * 60_000).toISOString(),
        }),
      })
    ).json()) as { id: string }[];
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
          answered_at: new Date(at.getTime() + (ordinal + 1) * 2 * 60_000).toISOString(),
        }))
      ),
    });
  }
});

test.afterAll(async () => {
  if (process.env.CI && DB && KEY) await clear();
});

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

test("Progress numbers with nothing real behind them: the trend alone, night and day", async ({
  page,
}) => {
  test.setTimeout(300_000);
  await asSeedStudent(page);
  for (const look of ["dark", "light"] as const)
    for (const [size, w, h] of SIZES)
      for (const [slug, name, alone] of STATS) {
        const at = `${name}, ${look}, ${size}`;
        await page.setViewportSize({ width: w, height: h });
        await page.goto(`/dashboard/student?page=progress&night=${look === "dark" ? 1 : 0}`);
        await page.addStyleTag({ content: "nextjs-portal { visibility: hidden !important; }" });
        const open = page.getByRole("button", { name: new RegExp(`^${name}`) }).first();
        await expect(open, at).toBeVisible({ timeout: 60_000 });
        await open.click();
        const trend = page.getByRole("region", { name, exact: true }).first();
        await expect(trend, at).toBeVisible({ timeout: 15_000 });
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(1200);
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
