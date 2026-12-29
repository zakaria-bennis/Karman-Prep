import { expect, test, type Page } from "@playwright/test";

// Progress after a full-length exam and the daily challenge (claude/progress-tracking). On 2026-12-09
// the founder finished a whole exam and Progress said 0m invested, 90 questions and 0:00 pacing: the
// page counted an exam's scored questions only and none of its time, and never counted a challenge
// answer. This writes the rows a short exam and a challenge leave behind, the way the exam's submit
// and the challenge's answer write them (exam_sittings, exam_responses with each question's seconds,
// daily_challenge_answers with its time), then reads every number off the page.
//
// What it does not do: take the exam through its screens. The seed has four invented questions, and
// an exam form needs 98; the write is shown by the founder's own sitting, whose seconds are stored
// (scripts/dev/progress-real-check.ts reads them back). This proves the read, end to end.
//
// The student is this test's own, made here and used by no other test, the way the founder was a
// brand-new student. The shared seed student also plays a Math Endless run (end-screens.spec.ts) on
// the same day, and those answers once made this page read 10 questions where this test wrote 5.
//
// It writes only to CI's throwaway database: it runs only when CI is set AND the database's host is
// localhost or 127.0.0.1 (e2e.yml's local stack). It takes away every row it wrote, by its own keys.

test.describe.configure({ retries: 0 });

const DB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
/** An invented student of this test's own (none of the shared seed accounts). */
const STUDENT = "e2e_progress_exam_student";
const SUBSCRIPTION = "sub_e2e_progress_exam";
const FORM = 97;
/** The seed's four invented fixture questions (scripts/seed-dev.mjs). */
const FIXTURES = [1, 2, 3, 4].map((n) => `0de00000-0000-4000-8000-${String(n).padStart(12, "0")}`);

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

const LOCAL_CI = (() => {
  if (!process.env.CI || !DB || !KEY) return false;
  try {
    return ["localhost", "127.0.0.1"].includes(new URL(DB).hostname);
  } catch {
    return false;
  }
})();

let sitting: string | null = null;
let madeForm = false;
let challengeDay: string | null = null;

/** How long a minute ago is here: a minute, and less in the first minutes of a Central day, so the exam that
 *  began six of them ago never began yesterday (a run at 12:03 a.m. counted two days practiced, 2026-12-28). */
function minuteAt(now: number) {
  const [h, m, s] = new Date(now)
    .toLocaleTimeString("en-GB", { timeZone: "America/Chicago" })
    .split(":")
    .map(Number);
  return Math.min(60_000, (((h * 60 + m) * 60 + s) * 1000) / 7);
}

/** Exam: three answered (40 s, 50 s and 30 s, two right) and one left blank. Challenge: two answers,
 *  20 s and 40 s, one right. All within the last few minutes, so one Central day whatever the hour. */
async function seed() {
  const now = Date.now();
  const iso = (msAgo: number) => new Date(now - msAgo).toISOString();
  const minute = minuteAt(now);
  const aMonthAgo = iso(30 * 86_400_000);
  // the student, shaped like the seed's own Pro student (scripts/seed-dev.mjs) and welcomed already,
  // so the portal opens on its pages
  const [user] = (await (
    await rest("users?on_conflict=clerk_id", {
      method: "POST",
      headers: { Prefer: "return=representation,resolution=merge-duplicates" },
      body: JSON.stringify({
        clerk_id: STUDENT,
        email: "e2e-progress-exam@karman.local",
        first_name: "Exam",
        last_name: "Student",
        role: "student",
        onboarding_completed_at: aMonthAgo,
        goal_sat_score: 1450,
      }),
    })
  ).json()) as { id: string }[];
  await rest("subscriptions?on_conflict=stripe_subscription_id", {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
    body: JSON.stringify({
      user_id: STUDENT,
      stripe_subscription_id: SUBSCRIPTION,
      stripe_customer_id: "cus_e2e_progress_exam",
      status: "active",
      plan_id: "pro",
      billing_term: "month",
      current_period_end: new Date(now + 30 * 86_400_000).toISOString(),
      created_at: aMonthAgo,
    }),
  });
  await rest("student_settings?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
    body: JSON.stringify({ user_id: user.id, welcomed_at: aMonthAgo }),
  });
  const forms = (await (
    await rest(`exam_forms?form=eq.${FORM}&select=form`, { method: "GET" })
  ).json()) as unknown[];
  if (!forms.length) {
    await rest("exam_forms", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ form: FORM, level: "standard", seed: "e2e-progress-exam" }),
    });
    madeForm = true;
  }
  const section = (score: number, right: number, scored: number) => ({
    score,
    low: score - 30,
    high: score + 30,
    right,
    scored,
    route: "harder",
    theta: 0,
    se: 1,
    domains: [],
  });
  const [row] = (await (
    await rest("exam_sittings", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        student_id: STUDENT,
        form: FORM,
        time_zone: "America/Chicago",
        opened_by: "window",
        started_at: iso(6 * minute),
        completed_at: iso(4 * minute),
        plan: {},
        result: {
          version: 1,
          form: FORM,
          total: 1000,
          low: 960,
          high: 1040,
          reading: section(500, 1, 2),
          math: section(500, 1, 1),
          previousTotal: null,
          improvement: null,
          coins: 0,
          predicted: { before: null, after: null },
          reinforce: [],
          pacing: { domains: [], modules: [] },
          minutes: { rw1: 1, rw2: 0, m1: 1, m2: 0 },
          completedAt: iso(4 * minute),
        },
      }),
    })
  ).json()) as { id: string }[];
  sitting = row.id;
  const answers: [string | null, boolean | null, number][] = [
    ["A", true, 40],
    ["B", true, 50],
    ["C", false, 30],
    [null, null, 0],
  ];
  await rest("exam_responses", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(
      answers.map(([answer, is_correct, seconds], position) => ({
        sitting_id: sitting,
        module: position < 2 ? "rw1" : "m1",
        position,
        question_id: FIXTURES[position],
        answer,
        is_correct,
        trial: position === 1,
        seconds,
      }))
    ),
  });
  // the challenge's own day key, as the challenge keeps it (UTC)
  challengeDay = new Date(now).toISOString().slice(0, 10);
  await rest("daily_challenge_answers", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(
      (["reading", "math"] as const).map((subject, i) => ({
        day: challengeDay,
        subject,
        student_id: STUDENT,
        question_id: FIXTURES[i],
        student_answer: "A",
        is_correct: i === 0,
        answered_at: iso((2 - i) * minute),
        active_ms: (i + 1) * 20_000,
      }))
    ),
  });
}

async function clear() {
  if (challengeDay)
    await rest(`daily_challenge_answers?student_id=eq.${STUDENT}&day=eq.${challengeDay}`, {
      method: "DELETE",
    });
  // its answers go with it (on delete cascade)
  if (sitting) await rest(`exam_sittings?id=eq.${sitting}`, { method: "DELETE" });
  if (madeForm) await rest(`exam_forms?form=eq.${FORM}`, { method: "DELETE" });
  await rest(`subscriptions?stripe_subscription_id=eq.${SUBSCRIPTION}`, { method: "DELETE" });
  // its settings go with it (on delete cascade). A row the portal wrote for the student on its own
  // can hold the account in place; on CI's throwaway database it is then simply left.
  await rest(`users?clerk_id=eq.${STUDENT}`, { method: "DELETE" }).catch(() => undefined);
}

async function asStudent(page: Page) {
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-dev-as": STUDENT },
    })
  );
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  await page.addLocatorHandler(
    page.getByRole("dialog", { name: "Today's challenge question" }),
    (d) => d.getByRole("button", { name: "Later" }).click()
  );
  // reads only: nothing this test does on the page is saved
  await page.route("**/*", (r) =>
    ["GET", "HEAD"].includes(r.request().method()) ||
    r.request().headers()["next-action"] === undefined
      ? r.fallback()
      : r.abort()
  );
}

test.describe("Progress after an exam and the challenge", () => {
  test.beforeAll(async () => {
    test.skip(!LOCAL_CI, "writes rows: CI's throwaway local database only");
    await seed();
  });
  test.afterAll(async () => {
    if (LOCAL_CI) await clear();
  });

  test("every number counts the exam's answers and time and the challenge's", async ({ page }) => {
    test.setTimeout(120_000);
    await asStudent(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/dashboard/student?page=progress");
    await expect(page.getByRole("heading", { name: "Progress", level: 1 })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator("html")).toHaveAttribute("data-kp-mode", /.+/, { timeout: 30_000 });
    const stats = page.getByRole("region", { name: "Activity" });
    const stat = (name: string) => stats.getByRole("button", { name: new RegExp(`^${name}`) });
    // 3 exam answers (the blank is not one) and 2 challenge answers
    await expect(stat("Questions answered")).toContainText("5");
    // 40 + 50 + 30 + 20 + 40 = 180 seconds
    await expect(stat("Time invested")).toContainText("3m");
    // 180 seconds over 5 answers
    await expect(stat("Pacing")).toContainText("0:36");
    await expect(stat("Exams taken")).toContainText("1");
    await expect(stat("Days practiced")).toContainText("1");
    await expect(stat("Platinum skills")).toContainText("0");
    // today's card under the calendar
    const card = page.getByRole("region", { name: "Calendar" }).locator("[aria-live=polite]");
    await expect(card).toContainText(/5\s*questions/);
    await expect(card).toContainText(/3m\s*invested/);
    // a finished exam is a finished task: it keeps the day (founder, 2026-12-23)
    await expect(page.getByRole("region", { name: "Streak" })).toContainText(/1\s*day streak/);
    await page.screenshot({ path: "portal-screens/progress-exam-numbers.png", fullPage: true });
  });
});
