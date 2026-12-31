// How many database trips each quiz step waits for one after another, on a made-up bank and a made-up
// student (src/test/stages.ts). A step that starts waiting for something it need not wait for fails here.
// Set STAGES_REPORT=1 to print the counts.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memorySupabase } from "@/test/memory-supabase";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { SLOTS, TRIP_MS, stagesOf } from "@/test/stages";
import type { RunView } from "@/lib/assembler/run-types";

vi.mock("server-only", () => ({}));
const STUDENT = "user_stages_student";
const db = memorySupabase(
  {
    ...memoryBank({ perSkill: 30 }),
    users: [{ id: "u1", clerk_id: STUDENT, role: "student" }],
    subscriptions: [],
    plan_grants: [],
  },
  {
    latencyMs: TRIP_MS,
    slots: SLOTS,
    rpc: { catalog_pool_rows: memoryPoolRows(() => db.tables) },
  }
);
const KEEP = new Set(Object.keys(db.tables));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
vi.mock("@/lib/analytics/server", () => ({ trackServer: async () => undefined }));
// what goes on after the student has their answer is not waited for
vi.mock("next/server", async (real) => ({ ...(await real<object>()), after: () => undefined }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import * as play from "./play-actions";
import * as quiz from "./quiz-run-actions";
import { loadTrialStatus } from "@/lib/assembler/time-trial-run";
import { PACE } from "@/lib/assembler/pace-guard";
import { challengeDayKey } from "@/lib/daily-challenge/selection";

/** The trips each step waits for now. In the comment: before the reads were made side by side. The
 *  student is on Free: an answer waits for two more, its turn and the count read in it (plan-room.ts). A
 *  plan without a limit waits for neither. */
const STAGES: Record<string, number> = {
  "skill set: start": 5, // 5
  "skill set: an answer": 6, // 5
  "skill set: the last answer": 14, // 14 (13 until the first tries paid: the search for earlier tries waits for the awards)
  "skill set: the last answer, its skill paid before": 13,
  "endless: the last answer": 14, // 14 (12 until the first tries paid: that search, and their write where the run itself earned nothing)
  "Daily 10: start": 7, // 9
  "Daily 10: the last answer": 14, // 17 (13 until the first tries paid: that search)
  "Daily 10 page: start": 6, // 7 (5 until it read the levels the student sees: one read more than fits beside the rest)
  "time trial, a domain: start": 4, // 5
  "time trial, a section: start": 4, // 5
  "time trial page: the rounds": 1, // 2
  "practice set: start": 4, // 6
  "Domain quiz: start": 4, // 7
  "level check: start": 17, // 20
  "challenge: start": 1, // 2
  "challenge: the first answer": 3, // 6
  "challenge: the last answer": 6, // 11
};

const lines: string[] = [];
async function step<T>(name: string, work: () => Promise<T>): Promise<T> {
  const { value, stages } = await stagesOf(work);
  lines.push(`${name.padEnd(42)} ${stages} stages, ${(stages * TRIP_MS) / 1000} s`);
  if (!process.env.STAGES_REPORT) expect(stages, name).toBe(STAGES[name]);
  return value;
}

beforeAll(() => {
  // one fixed day: the Daily 10's questions are chosen by the date, and on some days they need a trip fewer
  // (December 31, 2026 did), which failed this for everyone for a day
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-30T18:00:00Z") });
  let made = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(
    () => `80000000-0000-4000-8000-${String(++made).padStart(12, "0")}`
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
beforeEach(() => {
  db.tables.users[0].role = "student";
  for (const name of Object.keys(db.tables)) if (!KEEP.has(name)) db.tables[name] = [];
});
afterAll(() => {
  vi.useRealTimers();
  if (process.env.STAGES_REPORT) console.info(`\n${lines.join("\n")}\n`);
});

type Done = { ok: boolean; value?: unknown; error?: string };
function viewOf(r: Done): RunView {
  expect(r.error ?? null).toBeNull();
  const v = r.value as { view?: RunView } & RunView;
  return v.view ?? v;
}
const answer = (view: RunView, right = true) =>
  quiz.actionAnswerRunQuestion({
    runId: view.id,
    questionId: view.sections[0].questions.find((q) => !view.reviews[q.id])!.id,
    answer: right ? "A" : "B",
    seconds: 30,
  });
/** Answers up to the question that ends the run (`misses`: endless ends on its third miss), then measures it. */
async function lastAnswer(name: string, opened: RunView, count: number, right = true) {
  let view = opened;
  for (let i = 1; i < count; i++) {
    for (const row of db.tables.quiz_run_responses ?? []) row.answered_at = "2026-01-05T15:00:00Z";
    view = viewOf((await stagesOf(() => answer(view, right))).value);
  }
  for (const row of db.tables.quiz_run_responses ?? []) row.answered_at = "2026-01-05T15:00:00Z";
  const done = viewOf(await step(name, () => answer(view, right)));
  expect(done.completedAt).toBeTruthy();
}
const free = async <T>(work: () => Promise<T>) => (await stagesOf(work)).value;

describe("the trips a step waits for", { timeout: 120_000 }, () => {
  it("skill set: an answer, and the last one", async () => {
    const view = viewOf(
      await step("skill set: start", () =>
        play.actionStartSkillSet({ skillId: "m-linear-functions" })
      )
    );
    const next = viewOf(await step("skill set: an answer", () => answer(view)));
    await lastAnswer("skill set: the last answer", next, 7);
    const again = viewOf(
      await free(() => play.actionStartSkillSet({ skillId: "m-linear-functions" }))
    );
    await lastAnswer("skill set: the last answer, its skill paid before", again, 8);
  });

  it("endless: the answer that ends it", async () => {
    const view = viewOf(
      await free(() =>
        play.actionStartEndless({ scope: { kind: "skill", skillId: "m-linear-functions" } })
      )
    );
    await lastAnswer("endless: the last answer", view, 3, false);
  });

  it("Daily 10: opened, and its last answer", async () => {
    const view = viewOf(await step("Daily 10: start", () => play.actionDailyMix()));
    await lastAnswer("Daily 10: the last answer", view, 10);
  });

  it("Daily 10 from its own page", async () => {
    viewOf(await step("Daily 10 page: start", () => quiz.actionOpenDailyTen()));
  });

  it("time trials", async () => {
    viewOf(
      await step("time trial, a domain: start", () =>
        play.actionStartTrial({ scope: { kind: "domain", domain: "Algebra" } })
      )
    );
    viewOf(
      await step("time trial, a section: start", () =>
        play.actionStartTrial({ scope: { kind: "section", section: "Math" } })
      )
    );
    await step("time trial page: the rounds", () => loadTrialStatus(STUDENT));
  });

  it("practice set, Domain quiz and level check", async () => {
    viewOf(
      await step("practice set: start", () =>
        quiz.actionStartPracticeSet({ skillId: "ma-skill-linear-functions" })
      )
    );
    viewOf(
      await step("Domain quiz: start", () => play.actionStartDomainQuiz({ domainId: "algebra" }))
    );
    viewOf(await step("level check: start", () => quiz.actionStartDiagnostic()));
  });

  it("someone who is not a student is refused with nothing written", async () => {
    const run = viewOf(await free(() => play.actionStartSkillSet({ skillId: "m-circles" })));
    db.tables.users[0].role = "parent";
    const before = db.stats.writes.length;
    const day = challengeDayKey(new Date());
    const asked: (() => Promise<Done>)[] = [
      () => play.actionStartSkillSet({ skillId: "m-linear-functions" }),
      () => play.actionStartEndless({ scope: { kind: "skill", skillId: "m-linear-functions" } }),
      () => play.actionDailyMix(),
      () => play.actionStartTrial({ scope: { kind: "domain", domain: "Algebra" } }),
      () => play.actionStartTrial({ scope: { kind: "section", section: "Math" } }),
      () => play.actionChallengeToday(),
      () =>
        play.actionAnswerChallenge({
          subject: "reading",
          day,
          questionId: run.sections[0].questions[0].id,
          answer: "A",
        }),
      () => quiz.actionOpenDailyTen(),
      () => quiz.actionStartPracticeSet({ skillId: "ma-skill-linear-functions" }),
      () => play.actionStartDomainQuiz({ domainId: "algebra" }),
      () => quiz.actionStartTimeTrial({ section: "math" }),
      () => quiz.actionStartDiagnostic(),
      () => answer(run),
    ];
    for (const ask of asked) {
      const got = await free(ask);
      expect(got.ok).toBe(false);
    }
    expect(db.stats.writes.slice(before)).toEqual([]);
  });

  it("a student past the start limit is refused with nothing written", async () => {
    db.tables.quiz_runs = Array.from({ length: PACE.starts }, (_, i) => ({
      id: `r${i}`,
      student_id: STUDENT,
      kind: "practice-set",
      scope: `old-${i}`,
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
    }));
    const before = db.stats.writes.length;
    for (const ask of [
      () => play.actionStartTrial({ scope: { kind: "domain", domain: "Algebra" } }),
      () => quiz.actionStartPracticeSet({ skillId: "ma-skill-linear-functions" }),
      () => play.actionStartDomainQuiz({ domainId: "algebra" }),
    ])
      expect((await free<Done>(ask)).ok).toBe(false);
    expect(db.stats.writes.slice(before)).toEqual([]);
  });

  it("the daily challenge: opened, and both its answers", async () => {
    const value = async (r: Promise<Done>) => {
      const got = await r;
      expect(got.error ?? null).toBeNull();
      return got.value as never;
    };
    // the day's two questions are found once and kept, so the student measured is not the first of the day
    await free(() => play.actionChallengeToday());
    const today: play.ChallengeToday = await step("challenge: start", () =>
      value(play.actionChallengeToday())
    );
    const give = (i: number) =>
      value(
        play.actionAnswerChallenge({
          subject: today.questions[i].subject,
          day: challengeDayKey(new Date()),
          questionId: today.questions[i].question.id,
          answer: "A",
        })
      );
    await step("challenge: the first answer", () => give(0));
    const end: { done: play.ChallengeDone } = await step("challenge: the last answer", () =>
      give(1)
    );
    expect(end.done.coins.total).toBeGreaterThan(0);
    expect(end.done.results).toHaveLength(2);
  });
});
