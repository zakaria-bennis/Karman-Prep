// The plan's questions and a person's pace hold on every way into the bank: time trials, and the
// earlier lesson quiz. Invented questions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memorySupabase } from "@/test/memory-supabase";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import type { RunView } from "./run-types";
import { SKILLS72 } from "@/lib/skills/ids72";
import { STALE_MS } from "./hand-in-turn";
import { TRIAL_PACE } from "./pace-guard";

vi.mock("server-only", () => ({}));
const STUDENT = "user_made_up";
const ATTEMPT = "00000000-0000-4000-8000-000000000001";
const bank = memoryBank({ perSkill: 30 });
const onLesson = bank.quiz_questions.filter((q) => q.subject === "math").slice(0, 5);
for (const q of onLesson) Object.assign(q, { node_id: "ma-03", difficulty_level: 7 });
const db = memorySupabase(
  {
    ...bank,
    users: [{ id: "u1", clerk_id: STUDENT, role: "student" }],
    subscriptions: [],
    plan_grants: [],
  },
  {
    rpc: {
      catalog_pool_rows: memoryPoolRows(() => db.tables),
      start_quiz_attempt_atomic: () => ({ id: ATTEMPT, node_id: "ma-03" }),
    } as never,
  }
);
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(f: T) => f,
}));

const { actionAnswerRunQuestion, actionOpenDailyTen, actionSubmitRunSection } =
  await import("@/app/learn/quiz-run-actions");
const { actionStartSkillSet, actionStartTrial } = await import("@/app/learn/play-actions");
const { actionStartQuiz } = await import("@/app/learn/quiz-actions");
const { getUsage } = await import("@/lib/plans");

const onPro = () =>
  (db.tables.plan_grants = [
    {
      id: "00000000-0000-4000-8000-0000000000a1",
      user_id: STUDENT,
      plan_id: "pro",
      source: "admin",
      source_ref: null,
      sponsor_user_id: null,
      created_at: "2026-01-01T00:00:00Z",
      starts_at: "2026-01-01T00:00:00Z",
      expires_at: null,
      revoked_at: null,
    },
  ]);

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  for (const t of [
    "quiz_runs",
    "quiz_run_responses",
    "time_trial_runs",
    "plan_grants",
    "webhook_events",
  ])
    db.tables[t] = [];
});

async function start(subject: "math" | "reading" = "math") {
  const section = subject === "math" ? "Math" : "Reading and Writing";
  const started = await actionStartTrial({ scope: { kind: "section", section } });
  return started.ok ? (started.value.view as RunView) : null;
}
const handIn = (view: RunView) =>
  actionSubmitRunSection({
    runId: view.id,
    sectionKey: view.sections[0].key,
    answers: Object.fromEntries(view.sections[0].questions.map((q) => [q.id, "A"])),
    seconds: 900,
  });

describe("time trials", { timeout: 60_000 }, () => {
  it("count toward Free's 50 questions, and end with them", async () => {
    let answered = 0;
    for (let round = 0; round < 5; round++) {
      const view = await start();
      if (!view) break;
      expect((await handIn(view)).ok).toBe(true);
      answered += view.sections[0].questions.length;
    }
    expect(answered).toBeLessThanOrEqual(50);
    expect((await getUsage(STUDENT, undefined)).questionsAnswered).toBe(answered);
  });

  const skillTrial = async (id: string) => {
    const started = await actionStartTrial({ scope: { kind: "skill", skillId: id } });
    return started.ok ? started.value.view : null;
  };
  const used = async () => (await getUsage(STUDENT, undefined)).questionsAnswered;
  const mathSkills = SKILLS72.filter((s) => s.section === "Math").map((s) => s.id);

  it("are graded while the plan has questions left", async () => {
    const math = (await start("math"))!;
    const reading = (await start("reading"))!;
    const third = (await skillTrial(mathSkills[0]))!;
    expect((await handIn(math)).ok).toBe(true);
    expect((await handIn(reading)).ok).toBe(true);
    expect(await used()).toBe(49);
    // the plan's last question
    const [row] = db.tables.quiz_run_responses as Record<string, unknown>[];
    db.tables.quiz_run_responses.push({ ...row, id: "x", question_id: "x" });
    expect(await handIn(third)).toMatchObject({ ok: false, limit: true });
    expect(await used()).toBe(50);
  });

  it("are graded one at a time, each after the one before it is counted", async () => {
    const math = (await start("math"))!;
    const reading = (await start("reading"))!;
    const open: RunView[] = [math, reading];
    for (const id of mathSkills) {
      if (open.length === 6) break;
      const view = await skillTrial(id);
      if (view) open.push(view);
    }
    expect(open).toHaveLength(6);
    const results = await Promise.all(open.map(handIn));
    const graded = open.filter((_, i) => results[i].ok);
    const sizes = graded.map((v) => v.sections[0].questions.length);
    const total = sizes.reduce((a, b) => a + b, 0);
    expect(graded.length).toBeLessThan(open.length);
    // the last one graded began with a question left
    expect(total - Math.max(...sizes)).toBeLessThan(50);
    for (const r of results) if (!r.ok) expect(r.limit).toBe(true);
    expect(db.tables.webhook_events).toEqual([]);
  });

  it("wait their turn, and take over one left behind", async () => {
    const view = (await start("math"))!;
    db.tables.webhook_events = [
      {
        source: "trial-hand-in",
        external_event_id: STUDENT,
        raw_payload: { by: "stopped" },
        processed_at: new Date(Date.now() - STALE_MS - 1000).toISOString(),
      },
    ];
    expect((await handIn(view)).ok).toBe(true);
    expect(db.tables.webhook_events).toEqual([]);
  });

  it("say that the same again may go through when another round is still being graded", async () => {
    const view = (await start("math"))!;
    db.tables.webhook_events = [
      {
        source: "trial-hand-in",
        external_event_id: STUDENT,
        raw_payload: { by: "another" },
        processed_at: new Date(Date.now() + 60 * STALE_MS).toISOString(),
      },
    ];
    // its wait is over at once: every look at the clock is ten seconds later
    let now = Date.now();
    const clock = vi.spyOn(Date, "now").mockImplementation(() => (now += 10_000));
    expect(await handIn(view)).toMatchObject({ ok: false, passing: true });
    clock.mockRestore();
    db.tables.webhook_events = [];
    expect((await handIn(view)).ok).toBe(true);
    // a run that is not there is refused for good
    const gone = await handIn({ ...view, id: "00000000-0000-4000-8000-0000000000ff" });
    expect(gone).toMatchObject({ ok: false, gone: true });
    expect(gone).not.toHaveProperty("passing");
  });

  it("count every question of a round whose time ran out, left blank or not", async () => {
    const view = (await start("math"))!;
    const run = db.tables.quiz_runs.find((r) => r.id === view.id)!;
    run.started_at = new Date(Date.now() - 2 * 3_600_000).toISOString();
    const ids = view.sections[0].questions.map((q) => q.id);
    const done = await actionSubmitRunSection({
      runId: view.id,
      sectionKey: view.sections[0].key,
      answers: { [ids[0]]: "A" },
      seconds: 900,
    });
    expect(done.ok).toBe(true);
    // the round's end shows each one's answer
    const { reviews } = (done as { value: RunView }).value;
    expect(Object.keys(reviews).sort()).toEqual([...ids].sort());
    expect(ids.every((id) => reviews[id].correct_answer)).toBe(true);
    expect(await used()).toBe(ids.length);
  });

  it("say how many questions are left when there are too few for one", async () => {
    expect((await handIn((await start("math"))!)).ok).toBe(true);
    expect((await handIn((await start("reading"))!)).ok).toBe(true);
    const said = {
      ok: false,
      limit: true,
      error: expect.stringMatching(/^You have 1 free question left/),
    };
    expect(await actionStartTrial({ scope: { kind: "section", section: "Math" } })).toMatchObject(
      said
    );
    expect(
      await actionStartTrial({ scope: { kind: "skill", skillId: mathSkills[0] } })
    ).toMatchObject(said);
  });

  it("are graded for a student who sits many, and not at a pace nobody could sit", async () => {
    onPro();
    for (let round = 0; round < TRIAL_PACE.finished; round++) {
      expect((await handIn((await start())!)).ok).toBe(true);
      // a few minutes apart: starting many at once has its own limit (PACE.starts)
      for (const run of db.tables.quiz_runs as Record<string, unknown>[])
        run.started_at = new Date(Date.now() - 5 * 60_000).toISOString();
    }
    expect(await handIn((await start())!)).toMatchObject({
      ok: false,
      error: "That was very fast. Take a minute, then carry on.",
    });
    // an hour on, they carry on
    for (const run of db.tables.quiz_runs as Record<string, unknown>[])
      if (run.completed_at) run.completed_at = new Date(Date.now() - 2 * 3_600_000).toISOString();
    expect((await handIn((await start())!)).ok).toBe(true);
  });
});

describe("work begun before Pro ended", { timeout: 60_000 }, () => {
  /** Pro is over, and Free's 50 questions were used long ago. */
  const proEnds = () => {
    db.tables.plan_grants = [];
    const run = {
      id: "00000000-0000-4000-8000-0000000000e1",
      student_id: STUDENT,
      kind: "practice-set",
      run_key: "earlier",
      scope: "earlier",
      form: { sections: [] },
      completed_at: "2026-01-01T00:00:00Z",
    };
    (db.tables.quiz_runs as unknown[]).push(run);
    for (let i = 0; i < 50; i++)
      (db.tables.quiz_run_responses as unknown[]).push({
        run_id: run.id,
        question_id: `earlier-${i}`,
        ordinal: i,
        answered_at: "2026-01-01T00:00:00Z",
      });
  };
  const answerNext = async (view: RunView) => {
    const q = view.sections[0].questions.find((x) => !view.reviews[x.id])!;
    return actionAnswerRunQuestion({
      runId: view.id,
      questionId: q.id,
      answer: "A",
      seconds: 20,
      usedHint: false,
    });
  };
  const viewIn = (r: unknown): RunView => {
    const { value } = r as { value: RunView & { view?: RunView } };
    return value.view ?? value;
  };
  const skillId = SKILLS72.find((s) => s.section === "Math")!.id;

  it.each([
    ["a Daily 10", () => actionOpenDailyTen()],
    ["a skill set", () => actionStartSkillSet({ skillId })],
  ])("%s with an answer in it can be finished", async (_, begin) => {
    onPro();
    let view = viewIn(await begin());
    view = viewIn(await answerNext(view));
    proEnds();
    // it opens again where they were, and goes on to its end
    view = viewIn(await begin());
    for (let i = 0; i < 12 && !view.completedAt; i++) view = viewIn(await answerNext(view));
    expect(view.completedAt).toBeTruthy();
  });

  it("one with no answer yet is new work, and so is anything started now", async () => {
    onPro();
    const view = viewIn(await actionOpenDailyTen());
    proEnds();
    expect(await answerNext(view)).toMatchObject({ ok: false, limit: true });
    expect(await actionStartSkillSet({ skillId })).toMatchObject({ ok: false, limit: true });
  });

  it("a set that Free began stops at the plan's last question", async () => {
    const view = viewIn(await actionStartSkillSet({ skillId }));
    const second = viewIn(await answerNext(view));
    proEnds();
    expect(await answerNext(second)).toMatchObject({ ok: false, limit: true });
  });

  it("a time trial whose clock was running is graded", async () => {
    onPro();
    const view = (await start("math"))!;
    proEnds();
    expect((await handIn(view)).ok).toBe(true);
    expect(await start("math")).toBeNull();
  });
});

describe("the earlier lesson quiz", () => {
  it("serves only what the plan opens", async () => {
    await expect(actionStartQuiz("ma-03")).rejects.toThrow("no questions yet");
    onPro();
    expect((await actionStartQuiz("ma-03")).questions).toHaveLength(5);
  });
});
