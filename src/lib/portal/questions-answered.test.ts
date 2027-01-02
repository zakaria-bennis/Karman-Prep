// One number of questions answered, wherever it stands: the student's Progress, the admin's person page
// and the days a parent reads. Time trials, the level check, exams and the challenge all count; a
// question the clock ran out on (kept as a blank row) does not. Made-up student, made-up database.
import { describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { MADE_UP, memoryStudent } from "@/test/memory-student";

const now = Date.now();
const state = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: MADE_UP.clerkId }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { answeredBy } from "@/lib/admin/portal/people";
import { buildDailyReport } from "@/lib/parent/daily-report-build";
import { dayAnswers } from "@/lib/parent/day-answers";
import { loadPracticeActivity } from "@/lib/progress-glance/server";
import { centralDay } from "@/lib/dates/test-day";
import { studentContextFor } from "@/lib/student/context";
import { loadPortalData } from "./load";

type Row = Record<string, unknown>;

/** The busy student with the last question of every time trial left blank when the clock ran out. */
function student() {
  const tables = memoryStudent({ nowMs: now });
  const trials = new Set(tables.quiz_runs.filter((r) => r.kind === "time-trial").map((r) => r.id));
  const last = new Map<unknown, Row>();
  for (const r of tables.quiz_run_responses) if (trials.has(r.run_id)) last.set(r.run_id, r);
  for (const r of last.values()) Object.assign(r, { student_answer: "", is_correct: false });
  state.client = memorySupabase(tables).client;
  return { tables, trials, blanks: last.size };
}

async function open() {
  const ctx = (await studentContextFor(MADE_UP.clerkId, false))!;
  return loadPortalData(ctx, undefined, { sittings: "none" });
}

describe("questions answered", () => {
  it("counts every answered question once, a time trial's too, as the admin page does", async () => {
    const { trials, blanks } = student();
    expect(trials.size).toBeGreaterThan(2);
    expect(blanks).toBe(trials.size);
    const data = await open();
    const shown = data.student.log!.reduce((n, d) => n + d.questions, 0);
    expect(shown).toBe((await answeredBy(state.client as never, MADE_UP.clerkId))!.count);
  }, 30_000);

  it("moves no skill's level with a time trial", async () => {
    const { tables, trials } = student();
    const withTrials = (await open()).skills;
    const without = {
      ...tables,
      quiz_run_responses: tables.quiz_run_responses.filter((r) => !trials.has(r.run_id)),
    };
    state.client = memorySupabase(without).client;
    expect((await open()).skills).toEqual(withTrials);
  }, 30_000);

  it("is the same day's count for a parent, trial, exam and challenge included", async () => {
    const { tables, trials } = student();
    const exam = tables.exam_sittings.at(-1)!;
    const trial = tables.quiz_runs.find((r) => trials.has(r.id))!;
    // the day of its middle answer: near midnight a trial can begin on one day and be answered on the next
    const answers = tables.quiz_run_responses.filter((r) => r.run_id === trial.id);
    const middle = answers[Math.floor(answers.length / 2)];
    for (const at of [exam.completed_at, middle.answered_at] as string[]) {
      const day = centralDay(Date.parse(at));
      const others = await dayAnswers(state.client as never, MADE_UP.clerkId, day);
      const report = buildDailyReport(
        { answers: others, homework: [], notes: [] },
        { day, timeZone: "America/Chicago", now: new Date(now) }
      );
      const on = (r: Row) => centralDay(Date.parse(String(r.answered_at))) === day;
      const wanted =
        tables.quiz_run_responses.filter(
          (r) => trials.has(r.run_id) && r.student_answer !== "" && on(r)
        ).length +
        tables.exam_responses.filter(
          (r) =>
            r.answer !== null &&
            tables.exam_sittings.some(
              (s) => s.id === r.sitting_id && centralDay(Date.parse(String(s.completed_at))) === day
            )
        ).length +
        tables.daily_challenge_answers.filter(on).length;
      expect(wanted).toBeGreaterThan(9);
      expect(report.answered).toBe(wanted);
      // an exam's and the challenge's answers name no skill
      expect(report.skills.every((s) => s.label !== "A skill")).toBe(true);
    }
  });

  it("leaves a time trial's blank rows out of a teacher's and an email's week", async () => {
    const { tables } = student();
    const all = (
      await loadPracticeActivity([MADE_UP.clerkId], new Date(0), state.client as never)
    ).get(MADE_UP.clerkId)!.answers.length;
    expect(all).toBe(
      tables.catalog_practice_responses.length +
        tables.quiz_run_responses.filter((r) => r.student_answer !== "").length
    );
  });
});
