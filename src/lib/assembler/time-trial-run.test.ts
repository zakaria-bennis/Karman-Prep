import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BankItem } from "./forms";
import { MODULE_BLUEPRINT } from "./forms";
import type { RunRecord, RunResponse } from "./run-types";

const m = vi.hoisted(() => ({
  findOpenRun: vi.fn(),
  abandonOpenRun: vi.fn(),
  latestFinishedRun: vi.fn(),
  answeredInRuns: vi.fn(),
  insertRun: vi.fn(),
  loadResponses: vi.fn(),
  updateRun: vi.fn(),
  getOwnedRun: vi.fn(),
  // the guarded write: applies the change to the result as the row holds it
  stored: null as null | Record<string, unknown>,
  changeRunResult: vi.fn(),
  loadAdmittedBank: vi.fn(),
  skills72Of: vi.fn(),
  loadQuizAccess: vi.fn(),
  skillAnswers: vi.fn(),
  runAnswers: [] as {
    question_id?: string;
    skill_id: string;
    is_correct: boolean;
    answered_at: string;
  }[],
  inserts: [] as { table: string; row: Record<string, unknown> }[],
  updates: [] as { table: string; row: Record<string, unknown> }[],
  assigned: [] as { id: string }[],
  /** Answers kept as they were given (quiz_run_picks), and a read of them that fails. */
  picks: [] as { question_id: string; answer: string | null; answered_at: string }[],
  picksError: null as null | { message: string },
}));

vi.mock("./run-store", () => ({
  abandonOpenRun: m.abandonOpenRun,
  findOpenRun: m.findOpenRun,
  latestFinishedRun: m.latestFinishedRun,
  answeredInRuns: m.answeredInRuns,
  loadResponses: m.loadResponses,
  updateRun: m.updateRun,
  getOwnedRun: m.getOwnedRun,
}));
// two starts at once are two-tabs.test.ts: here every start makes its own
vi.mock("./one-start", () => ({
  insertOneStart: async (input: unknown) => ({ run: await m.insertRun(input), made: true }),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/play/server/pool72", () => ({
  pool72: m.loadAdmittedBank,
  skills72Of: m.skills72Of,
}));
vi.mock("@/lib/play/server/run-result", () => ({ changeRunResult: m.changeRunResult }));
vi.mock("./plan-gate", () => ({ loadQuizAccess: m.loadQuizAccess }));
// The view is the run machinery's own (tested with it); here it echoes the record.
vi.mock("./run-view", async (actual) => ({
  ...(await actual<typeof import("./run-view")>()),
  buildView: (r: RunRecord) => ({ id: r.id, sections: r.form.sections }),
}));
vi.mock("@/lib/student/skill-levels-server", () => ({ loadSkillAnswers: m.skillAnswers }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from(table: string) {
      const chain = {
        select: () => chain,
        eq: () => chain,
        is: () => chain,
        not: () => chain,
        in: () => chain,
        gte: () => chain,
        lte: () => chain,
        order: () => chain,
        limit: () =>
          Promise.resolve(
            table === "quiz_run_picks"
              ? { data: m.picks, error: m.picksError }
              : { data: table === "quiz_run_responses" ? m.runAnswers : m.assigned, error: null }
          ),
        insert: (row: Record<string, unknown>) => {
          m.inserts.push({ table, row });
          return Promise.resolve({ error: null });
        },
        update: (row: Record<string, unknown>) => {
          m.updates.push({ table, row });
          return chain;
        },
      };
      return chain;
    },
  }),
}));

import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { PlanLimitError } from "./plan-limit";
import { TRIAL_GRACE_MS } from "@/lib/student/time-trial";
import {
  abandonStaleTrial,
  beginTrial,
  finishTimeTrial,
  loadBaselineAnswers,
  startTimeTrial,
  trialRoundOf,
  trialTimeIsUp,
} from "./time-trial-run";

function readingBank(): { items: BankItem[]; snapshots: Map<string, unknown> } {
  const items: BankItem[] = [];
  for (const { domainId } of MODULE_BLUEPRINT.reading)
    for (let q = 0; q < 12; q++) {
      items.push({
        id: `${domainId}-${q}`,
        skillId: `${domainId}-skill-${q % 3}`,
        domainId,
        section: "reading",
        difficulty: (q % 5) + 1,
        family: `${domainId}-${q}`,
      });
    }
  return { items, snapshots: new Map(items.map((i) => [i.id, { id: i.id }])) };
}

const run = (over: Partial<RunRecord> = {}): RunRecord => ({
  id: "11111111-1111-4111-8111-111111111111",
  studentId: "student-1",
  kind: "time-trial",
  runKey: "time-trial:reading:x",
  scope: "reading",
  form: {
    title: "Time trial",
    grading: "end",
    trial: { round: 2, multiplier: 1, baseline: { accuracy: 0.8, basis: "default", sample: 0 } },
    sections: [
      {
        key: "rw1",
        title: "Reading and Writing, round 2",
        subject: "reading",
        seconds: 853,
        questionIds: ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10"],
      },
    ],
  },
  snapshots: [],
  sequence: [],
  startedAt: "2026-11-12T08:00:00.000Z",
  completedAt: null,
  result: null,
  ...over,
});

const answer = (questionId: string, isCorrect: boolean, studentAnswer = "A"): RunResponse => ({
  ordinal: 0,
  sectionKey: "rw1",
  questionId,
  skillId: "s",
  difficulty: 3,
  studentAnswer,
  isCorrect,
  usedHint: false,
  seconds: 60,
  answeredAt: "2026-11-12T08:10:00.000Z",
  levelBefore: null,
  levelAfter: null,
});

beforeEach(() => {
  m.picks = [];
  m.picksError = null;
  vi.clearAllMocks();
  m.stored = { right: 8, total: 10, sections: [], skills: [], tokens: 0 };
  m.changeRunResult.mockImplementation(
    async (_id: string, _who: string, change: (r: unknown) => Record<string, unknown> | null) => {
      const next = change(m.stored);
      if (next) m.stored = next;
      return next;
    }
  );
  m.inserts.length = 0;
  m.updates.length = 0;
  m.assigned = [];
  m.runAnswers = [];
  m.skillAnswers.mockResolvedValue([]);
  m.findOpenRun.mockResolvedValue(null);
  m.latestFinishedRun.mockResolvedValue(null);
  m.answeredInRuns.mockResolvedValue(new Map());
  m.loadResponses.mockResolvedValue([]);
  m.loadAdmittedBank.mockResolvedValue(readingBank());
  m.loadQuizAccess.mockResolvedValue({ questionsLeft: null, maxDifficulty: 5 });
  m.insertRun.mockImplementation(async (input) => ({
    ...run(),
    ...input,
    id: "22222222-2222-4222-8222-222222222222",
    startedAt: "2026-11-12T09:00:00.000Z",
    completedAt: null,
    result: null,
  }));
});

describe("startTimeTrial", () => {
  it("starts round one at the time of one real module", async () => {
    const view = await startTimeTrial("student-1", "reading");
    const input = m.insertRun.mock.calls[0][0];
    expect(input).toMatchObject({ kind: "time-trial", scope: "reading" });
    expect(input.form.trial).toEqual({
      round: 1,
      multiplier: 1,
      baseline: { accuracy: 0.8, basis: "default", sample: 0 },
    });
    expect(input.form.grading).toBe("end");
    expect(input.form.sections[0].questionIds).toHaveLength(27);
    expect(input.form.sections[0].seconds).toBe(1920);
    expect(view.sections[0]).toMatchObject({
      title: "Reading and Writing, round 1",
      seconds: 1920,
    });
  });

  it("takes the next round's pace from the latest finished round", async () => {
    const done = run({ completedAt: "2026-11-11T10:00:00.000Z" });
    done.result = {
      right: 9,
      total: 10,
      sections: [],
      skills: [],
      tokens: 0,
      trial: trialRoundOf(done, [], 0)!,
    };
    done.result.trial = { ...done.result.trial!, nextMultiplier: 0.9 };
    m.latestFinishedRun.mockResolvedValue(done);
    await startTimeTrial("student-1", "reading");
    const input = m.insertRun.mock.calls[0][0];
    expect(input.form.trial).toMatchObject({ round: 3, multiplier: 0.9 });
    expect(input.form.sections[0].seconds).toBe(1728);
  });

  it("resumes an open round while its time lasts, with the time that is left", async () => {
    // started ten minutes ago, 853 s allowed: 253 s left, and the same round comes back
    m.findOpenRun.mockResolvedValue(
      run({ startedAt: new Date(Date.now() - 600_000).toISOString() })
    );
    const view = await startTimeTrial("student-1", "reading");
    expect(m.insertRun).not.toHaveBeenCalled();
    expect(m.abandonOpenRun).not.toHaveBeenCalled();
    expect(view.id).toBe(run().id);
  });

  it("sets aside a round left open past its limit with nothing submitted, and starts a new one", async () => {
    // started Monday, Exit pressed (which does not submit), Start pressed again on Tuesday
    const stale = run({ startedAt: new Date(Date.now() - 86_400_000).toISOString() });
    m.findOpenRun.mockResolvedValue(stale);
    const view = await startTimeTrial("student-1", "reading");
    expect(m.abandonOpenRun).toHaveBeenCalledExactlyOnceWith(stale);
    expect(m.insertRun).toHaveBeenCalledOnce();
    expect(view.id).toBe("22222222-2222-4222-8222-222222222222");
    // not scored, not counted: nothing finished, so the next round's pace comes from the last
    // round that really finished (none here: round one)
    expect(m.changeRunResult).not.toHaveBeenCalled();
    expect(m.inserts.filter((i) => i.table === "time_trial_runs")).toHaveLength(0);
    expect(m.insertRun.mock.calls[0][0].form.trial).toMatchObject({ round: 1, multiplier: 1 });
  });

  it("draws the next round from questions not in the round just set aside", async () => {
    // three of each domain's twelve were in the abandoned round; nine fresh are enough for any domain
    const looked = readingBank()
      .items.filter((i) => Number(i.id.split("-").pop()) < 3)
      .map((i) => i.id);
    const stale = run({ startedAt: new Date(Date.now() - 86_400_000).toISOString() });
    stale.form.sections[0].questionIds = looked;
    m.findOpenRun.mockResolvedValue(stale);
    await startTimeTrial("student-1", "reading");
    const next: string[] = m.insertRun.mock.calls[0][0].form.sections[0].questionIds;
    expect(next).toHaveLength(27);
    expect(next.filter((id) => looked.includes(id))).toEqual([]);
  });

  it("a section pool too small to avoid the round just set aside still fills the module", async () => {
    // every question in the pool was in the abandoned round
    const looked = readingBank().items.map((i) => i.id);
    const stale = run({ startedAt: new Date(Date.now() - 86_400_000).toISOString() });
    stale.form.sections[0].questionIds = looked;
    m.findOpenRun.mockResolvedValue(stale);
    await startTimeTrial("student-1", "reading");
    expect(m.insertRun.mock.calls[0][0].form.sections[0].questionIds).toHaveLength(27);
  });

  it("leaves a round past its limit with answers saved to finish as usual", async () => {
    const late = run({ startedAt: new Date(Date.now() - 86_400_000).toISOString() });
    m.findOpenRun.mockResolvedValue(late);
    m.loadResponses.mockResolvedValue([answer("q1", true)]);
    const view = await startTimeTrial("student-1", "reading");
    expect(m.abandonOpenRun).not.toHaveBeenCalled();
    expect(view.id).toBe(late.id);
  });

  it("reopens a round past its limit with the answers kept as they were given, on its own clock", async () => {
    // the battery died during the round, or its submit did not get through at the end
    const late = run({ startedAt: new Date(Date.now() - 3_600_000).toISOString() });
    m.findOpenRun.mockResolvedValue(late);
    m.picks = [{ question_id: "q1", answer: "B", answered_at: late.startedAt }];
    const view = await startTimeTrial("student-1", "reading");
    expect(m.abandonOpenRun).not.toHaveBeenCalled();
    expect(m.insertRun).not.toHaveBeenCalled();
    expect(view.id).toBe(late.id);
    expect(view.picked).toEqual({ q1: { answer: "B", at: late.startedAt } });
    // no new time: the start is not written again, so its time is still up
    expect(m.updates).toHaveLength(0);
    expect(trialTimeIsUp(late)).toBe(true);
  });

  it("never sets a round aside when its answers could not be read", async () => {
    m.findOpenRun.mockResolvedValue(
      run({ startedAt: new Date(Date.now() - 3_600_000).toISOString() })
    );
    m.picksError = { message: "down" };
    await expect(startTimeTrial("student-1", "reading")).rejects.toThrow();
    expect(m.abandonOpenRun).not.toHaveBeenCalled();
  });

  it("keeps the per-question pace when the Free plan has fewer questions left", async () => {
    m.loadQuizAccess.mockResolvedValue({ questionsLeft: 9, maxDifficulty: 5 });
    await startTimeTrial("student-1", "reading");
    const section = m.insertRun.mock.calls[0][0].form.sections[0];
    expect(section.questionIds).toHaveLength(9);
    expect(section.seconds).toBe(640);
  });

  it("stops at the end of the Free plan and rejects unknown sections", async () => {
    m.loadQuizAccess.mockResolvedValue({ questionsLeft: 0, maxDifficulty: 5 });
    await expect(startTimeTrial("student-1", "reading")).rejects.toBeInstanceOf(PlanLimitError);
    await expect(startTimeTrial("student-1", "science")).rejects.toThrow();
  });
});

describe("a round's time, by the server's clock", () => {
  const started = Date.parse("2026-11-12T08:00:00.000Z");
  it("is up only once its limit and the grace for a late submit have passed", () => {
    expect(trialTimeIsUp(run(), started + 853_000)).toBe(false);
    expect(trialTimeIsUp(run(), started + 853_000 + TRIAL_GRACE_MS)).toBe(false);
    expect(trialTimeIsUp(run(), started + 853_000 + TRIAL_GRACE_MS + 1)).toBe(true);
  });
  it("a round with no limit is never up", () => {
    const untimed = run();
    untimed.form.sections[0].seconds = null;
    expect(trialTimeIsUp(untimed, started + 86_400_000)).toBe(false);
  });
});

describe("a round made ready behind its placard", () => {
  it("is not timed until Start, which sets the real start once", async () => {
    await startTimeTrial("student-1", "reading", true);
    const form = m.insertRun.mock.calls[0][0].form;
    expect(form.waiting).toBe(true);
    const made = { ...run(), form, startedAt: "2026-12-22T08:00:00.000Z" };
    expect(trialTimeIsUp(made, Date.parse("2026-12-22T20:00:00Z"))).toBe(false);
    m.getOwnedRun.mockResolvedValue(made);
    const { startedAt } = await beginTrial("student-1", "run-1");
    const row = m.updates.at(-1)!.row as { started_at: string; form: { waiting?: true } };
    expect(row.started_at).toBe(startedAt);
    expect(row.form.waiting).toBeUndefined();
    expect(Date.now() - Date.parse(startedAt)).toBeLessThan(5000);
    // pressed on a dead line, and heard three minutes later: its clock began at the press
    const late = await beginTrial("student-1", "run-1", 180_000);
    expect(Math.round((Date.now() - Date.parse(late.startedAt)) / 10_000)).toBe(18);
    // heard after its time: the answers are still to come, so it is not over before them
    const last = await beginTrial("student-1", "run-1", 86_400_000);
    expect(trialTimeIsUp({ ...made, form: { ...form, waiting: undefined }, ...last })).toBe(false);
    // pressed again (another tab): the round keeps its own start
    const count = m.updates.length;
    m.getOwnedRun.mockResolvedValue({ ...made, form: { ...form, waiting: undefined } });
    expect(await beginTrial("student-1", "run-1")).toEqual({ startedAt: made.startedAt });
    expect(m.updates).toHaveLength(count);
  });

  it("made ready on a plan that has ended since, it cannot be begun and is made again", async () => {
    const made = run();
    const wide = { mode: "trial", scope: { kind: "section", section: "Math" }, practiceSet: false };
    Object.assign(made.form, { waiting: true, play: wide });
    made.startedAt = new Date().toISOString();
    m.getOwnedRun.mockResolvedValue(made);
    m.loadQuizAccess.mockResolvedValue({ maxDifficulty: 6, questionsLeft: 50, practiceSet: true });
    await expect(beginTrial("student-1", "run-1")).rejects.toThrow();
    expect(m.updates).toEqual([]);
    expect(await abandonStaleTrial(made, [], Date.now(), { practiceSet: true })).toEqual(new Set());
    expect(await abandonStaleTrial(made, [], Date.now(), { practiceSet: false })).toBeNull();
  });

  it("never started, it is kept for an hour and then made again", async () => {
    const at = Date.parse("2026-12-22T08:00:00Z");
    const made = { ...run(), form: { ...run().form, waiting: true as const } };
    made.startedAt = new Date(at).toISOString();
    expect(await abandonStaleTrial(made, [], at + 30 * 60_000)).toBeNull();
    expect(m.abandonOpenRun).not.toHaveBeenCalled();
    // nobody saw its questions, so none counts as seen
    expect(await abandonStaleTrial(made, [], at + 61 * 60_000)).toEqual(new Set());
    expect(m.abandonOpenRun).toHaveBeenCalledOnce();
  });
});

describe("the accuracy baseline", () => {
  const skill = (subject: string) =>
    CATALOG_SKILLS.find((s) => (subject === "math") === (s.subject === "math"))!.id;
  it("freezes the student's own untimed accuracy in that section into the round", async () => {
    const recent = new Date(Date.now() - 86_400_000).toISOString();
    // 20 run answers and 20 catalog answers in Reading and Writing, 24 right; Math is ignored.
    m.runAnswers = [
      ...Array.from({ length: 20 }, (_, i) => ({
        skill_id: skill("reading"),
        is_correct: i < 12,
        answered_at: recent,
      })),
      ...Array.from({ length: 50 }, () => ({
        skill_id: skill("math"),
        is_correct: true,
        answered_at: recent,
      })),
    ];
    m.skillAnswers.mockResolvedValue(
      Array.from({ length: 20 }, (_, i) => ({
        skillId: skill("reading"),
        correct: i < 12,
        at: recent,
      }))
    );
    await startTimeTrial("student-1", "reading");
    const trial = m.insertRun.mock.calls[0][0].form.trial;
    expect(trial.baseline).toEqual({ accuracy: 0.6, basis: "history", sample: 40 });
  });

  it("files answers under the skills when asked, and does without when that fails", async () => {
    m.runAnswers = [
      { question_id: "q1", skill_id: skill("math"), is_correct: true, answered_at: "2026-12-20" },
    ];
    m.skillAnswers.mockResolvedValue([]);
    m.skills72Of.mockResolvedValueOnce(new Map([["q1", { id: "circles" }]]));
    expect(await loadBaselineAnswers("student-1", true)).toMatchObject([{ skill72: "circles" }]);
    m.skills72Of.mockRejectedValueOnce(new Error("offline"));
    const [plain] = await loadBaselineAnswers("student-1", true);
    expect(plain).toMatchObject({ section: "math", correct: true });
    expect(plain.skill72).toBeUndefined();
  });

  it("judges the round by the frozen baseline minus 5 points", async () => {
    const r = run({
      completedAt: "2026-11-12T08:40:00.000Z",
      result: { right: 6, total: 10, sections: [], skills: [], tokens: 0 },
    });
    r.form.trial = {
      round: 2,
      multiplier: 1,
      baseline: { accuracy: 0.6, basis: "history", sample: 40 },
    };
    const ids = r.form.sections[0].questionIds;
    const at = (n: number) =>
      trialRoundOf(
        r,
        ids.map((id, i) => answer(id, i < n)),
        600
      )!;
    expect(at(6)).toMatchObject({ bar: 0.55, held: true, nextMultiplier: 0.9 });
    expect(at(5)).toMatchObject({ held: false, nextMultiplier: 1 });
  });
});

describe("finishTimeTrial", () => {
  const finished = () =>
    run({
      completedAt: "2026-11-12T08:40:00.000Z",
      result: { right: 8, total: 10, sections: [], skills: [], tokens: 0 },
    });

  it("stores the round with the run and tightens the pace when accuracy holds", async () => {
    const rows = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10"].map((id, i) =>
      answer(id, i < 8)
    );
    m.assigned = [{ id: "33333333-3333-4333-8333-333333333333" }];
    const out = await finishTimeTrial(finished(), rows, 600);
    expect(out.result?.trial).toMatchObject({
      round: 2,
      multiplier: 1,
      accuracy: 0.8,
      held: true,
      nextMultiplier: 0.9,
      elapsedSeconds: 600,
      timeUp: false,
    });
    expect(m.changeRunResult).toHaveBeenCalledWith(out.id, "student-1", expect.any(Function));
    expect(m.stored).toEqual(out.result);
    const history = m.inserts.find((i) => i.table === "time_trial_runs")!.row;
    expect(history).toMatchObject({
      section: "reading",
      target_seconds: 853,
      goal_seconds: 569,
      next_target_seconds: 640,
      beat: true,
      reason: "beat",
      assignment_id: "33333333-3333-4333-8333-333333333333",
    });
    expect(m.updates.find((u) => u.table === "student_assignments")).toBeTruthy();
  });

  it("one resumed and handed in counts by every answer in it, those from before too", async () => {
    // four answered before the page was closed, one after it: half of ten
    const rows = Array.from({ length: 10 }, (_, i) => answer(`q${i + 1}`, false, i < 5 ? "A" : ""));
    expect((await finishTimeTrial(finished(), rows, 600)).result?.trial?.counted).toBe(true);
    const four = rows.map((r, i) => (i === 4 ? { ...r, studentAnswer: "" } : r));
    expect(trialRoundOf(finished(), four, 600)?.counted).toBe(false);
    // and with fewer than half, a tutor's trial stays open (founder, 2026-12-31)
    m.assigned = [{ id: "33333333-3333-4333-8333-333333333333" }];
    await finishTimeTrial(finished(), four, 853);
    expect(m.updates.find((u) => u.table === "student_assignments")).toBeFalsy();
    expect(m.inserts.find((i) => i.table === "time_trial_runs")!.row.assignment_id).toBeNull();
  });

  it("scores what was answered at time-up and keeps the pace", async () => {
    const rows = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10"].map((id, i) =>
      answer(id, i < 6, i < 7 ? "A" : "")
    );
    const out = await finishTimeTrial(finished(), rows, 2500);
    expect(out.result?.trial).toMatchObject({
      answered: 7,
      correct: 6,
      elapsedSeconds: 853,
      timeUp: true,
      held: false,
      nextMultiplier: 1,
    });
    expect(m.inserts[0].row).toMatchObject({ reason: "unfinished", finished: false });
  });

  it("takes its time from the server's clock, not the device's", async () => {
    const ten = (after: number) =>
      Array.from({ length: 10 }, (_, i) => ({
        ...answer(`q${i + 1}`, true),
        answeredAt: new Date(Date.parse(run().startedAt) + after * 1000).toISOString(),
      }));
    const round = async (after: number, device: number) => {
      m.stored = { right: 10, total: 10, sections: [], skills: [], tokens: 0 };
      return (await finishTimeTrial(finished(), ten(after), device)).result?.trial;
    };
    expect(await round(600, 60)).toMatchObject({ elapsedSeconds: 595, held: true });
    // the device's own count stands while the two agree
    expect(await round(600, 598)).toMatchObject({ elapsedSeconds: 598, held: true });
    // three hours late: every answer still counts, and the time is not beaten
    expect(await round(3 * 3600, 60)).toMatchObject({
      elapsedSeconds: 853,
      correct: 10,
      timeUp: true,
      held: false,
      nextMultiplier: 1,
    });
    // the hand in was held up by the line, and Karman had every answer in time: it counts whole
    m.picks = ten(0).map((r) => ({
      question_id: r.questionId,
      answer: r.studentAnswer,
      answered_at: r.answeredAt,
    }));
    expect(await round(3 * 3600, 500)).toMatchObject({ timeUp: false, held: true });
  });

  it("with no answer in it, is in no history and does no homework", async () => {
    m.assigned = [{ id: "33333333-3333-4333-8333-333333333333" }];
    const out = await finishTimeTrial(finished(), [answer("q1", false, "")], 30);
    expect(out.result?.trial).toMatchObject({ answered: 0, counted: false, held: false });
    expect(m.inserts).toEqual([]);
    expect(m.updates).toEqual([]);
  });

  it("does nothing twice", async () => {
    const once = await finishTimeTrial(finished(), [answer("q1", true)], 100);
    await finishTimeTrial(once, [answer("q1", true)], 100);
    expect(m.changeRunResult).toHaveBeenCalledTimes(1);
  });

  it("keeps what was saved on the run since (a guarded write), and stores the round once", async () => {
    // another request stored the round already: nothing written over, no second history row
    m.stored = { right: 8, total: 10, sections: [], skills: [], tokens: 0, trial: { round: 2 } };
    m.getOwnedRun.mockImplementation(async () => ({ ...finished(), result: m.stored }));
    const out = await finishTimeTrial(finished(), [answer("q1", true)], 100);
    expect(m.stored).toMatchObject({ trial: { round: 2 } });
    // the second request shows the round as the run holds it, not its own
    expect(out.result).toEqual(m.stored);
    expect(m.inserts.filter((i) => i.table === "time_trial_runs")).toEqual([]);
  });
});
