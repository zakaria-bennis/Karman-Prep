import { beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTION_BANK } from "@/lib/marketing/offer";
import { predictionOf, scoredExams } from "@/lib/portal/predicted";
import { daysOfExams } from "@/lib/pro-guarantee/store";
import type { FormItems, SittingPlan } from "./plan";
import { EXAM_COINS, type ExamResult } from "./result";
import type { Access } from "./service";
import type { SittingRecord } from "./store";

// What an exam says about itself is true: it is dated when it ended, its ending holds the predicted score
// Progress shows, and only one runs at a time. The store is a small one in memory. Invented ids only.
const m = vi.hoisted(() => ({
  sittings: [] as unknown[],
  runs: [] as unknown[],
  picks: vi.fn(),
  /** The answers read back for a sitting. */
  answers: [] as unknown[],
  /** Called just before a sitting is saved, as another tab would act at that moment. */
  meanwhile: null as null | (() => void),
  /** Called just before a plan is saved, which then finds another tab's. */
  planMeanwhile: null as null | (() => void | Promise<unknown>),
}));
const all = () => m.sittings as SittingRecord[];
vi.mock("server-only", () => ({}));
vi.mock("@/lib/student-memory/store", () => ({ readNotes: async () => [] }));
vi.mock("@/lib/portal/characters-kept", () => ({ rememberSoon: () => undefined }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database in tests");
  },
}));
vi.mock("./store", async (original) => ({
  ...(await original<object>()),
  formNumbers: async () => [99, ...Array.from({ length: 20 }, (_, i) => i + 1)],
  formBuiltAt: async () => "2026-12-01T00:00:00Z",
  loadForm: async (form: number) => ({ form, level: "standard", items: ITEMS }),
  studentFacts: async () => ({ userId: "user-1", timeZone: "America/Chicago", accommodation: 1 }),
  openPicks: async () => [],
  completePicks: m.picks,
  olderFullTests: async () => m.runs,
  paceNorms: async () => new Map(),
  skill72Tags: async () => new Map(),
  readResponses: async () => m.answers,
  writeResponses: async () => undefined,
  writeMarks: async () => undefined,
  saveOpenAnswers: async () => ({ state: "saved", saved: 0 }),
  sittingsOf: async () => [...all()].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  sittingById: async (id: string) => all().find((s) => s.id === id) ?? null,
  findSitting: async (_: string, form: number) => all().find((s) => s.form === form) ?? null,
  savePlan: async (id: string, from: SittingPlan, to: SittingPlan) => {
    const other = m.planMeanwhile;
    m.planMeanwhile = null;
    await other?.();
    if (sat(Number(id.slice(1))).plan.rev !== from.rev) return false;
    change(id, { plan: { ...to, rev: from.rev + 1 } });
    return true;
  },
  completeSitting: async (id: string, result: ExamResult, coins: number) => {
    if (sat(Number(id.slice(1))).completedAt) return false;
    change(id, { result, coins, completedAt: result.completedAt });
    return true;
  },
  deleteSitting: async (id: string) => {
    m.sittings = all().filter((s) => s.id !== id);
  },
  deleteUnfinished: async (id: string) => {
    m.sittings = all().filter((s) => s.id !== id || s.completedAt);
  },
  insertSitting: async (made: { form: number; plan: SittingPlan }) => {
    m.meanwhile?.();
    m.meanwhile = null;
    if (all().some((s) => s.form === made.form)) throw new Error("Exam already started");
    const saved = running(made.form, made.plan.modules[0].startedAt!, 1);
    m.sittings = [...all(), saved];
    return saved;
  },
}));
vi.mock("./questions", async (original) => ({
  ...(await original<object>()),
  loadExamQuestions: async () => new Map(),
  unservableIds: async () => [],
}));

import { endBreak, examList, sittingState, startExam, startInfo, submitModule } from "./service";
import { formOfShown as E } from "./placement";
import { newPlan } from "./plan";

const part = (prefix: string, n: number) => ({
  questionIds: Array.from({ length: n }, (_, i) => `${prefix}-${i}`),
  trialIds: [],
});
const ITEMS: FormItems = {
  reading: { module1: part("r1", 27), easier: part("re", 27), harder: part("rh", 27) },
  math: { module1: part("m1", 22), easier: part("me", 22), harder: part("mh", 22) },
};
const pro: Access = { testSwitch: false, planId: "pro", limit: QUESTION_BANK.proTests };
const change = (id: string, over: Partial<SittingRecord>) => {
  m.sittings = all().map((s) => (s.id === id ? { ...s, ...over } : s));
};
const running = (form: number, startedAt: string, accommodation = 1): SittingRecord => ({
  id: `s${form}`,
  studentId: "student",
  form,
  timeZone: "America/Chicago",
  openedBy: "window",
  startedAt,
  plan: newPlan({
    form,
    level: "standard",
    items: ITEMS,
    accommodation,
    startedAt: new Date(startedAt),
  }),
  completedAt: null,
  result: null,
  coins: 0,
});
const done = (form: number, at: string, total: number): SittingRecord => ({
  ...running(form, at),
  completedAt: at,
  result: {
    total,
    reading: { score: total / 2, right: 20, scored: 50 },
    math: { score: total / 2, right: 20, scored: 40 },
  } as unknown as ExamResult,
});
const after = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * 60_000);
const start = (form: number, now: Date) =>
  startExam({ studentId: "student", form, access: pro, timeZone: null, now });
const submit = (form: number, module: "rw1" | "rw2" | "m1" | "m2", now: Date) =>
  submitModule({
    studentId: "student",
    userId: "user-1",
    sittingId: `s${form}`,
    module,
    answers: [],
    now,
  });
const sat = (form: number) => all().find((s) => s.form === form)!;
/** The predicted score Progress shows, from what is saved. */
const progress = (now: Date) =>
  predictionOf(
    scoredExams({
      runs: [],
      sittings: all().flatMap((s) =>
        s.completedAt
          ? [{ id: s.id, form: s.form, completed_at: s.completedAt, result: s.result }]
          : []
      ),
    }),
    now.getTime()
  ).now;

/** Monday, 9 am Central. The whole exam lasts 144 minutes: 64, a 10-minute break, 70. */
const MONDAY = "2026-12-14T15:00:00.000Z";
const THURSDAY = new Date("2026-12-17T20:00:00.000Z");

beforeEach(() => {
  m.sittings = [];
  m.answers = [];
  m.runs = [];
  m.meanwhile = null;
  m.planMeanwhile = null;
  m.picks.mockReset();
});

describe("an exam left until its time ran out", () => {
  it("is dated when its time ran out, not when it was opened again", async () => {
    m.sittings = [running(99, MONDAY)];
    const state = await sittingState("student", 99, "user-1", THURSDAY);
    expect(state?.finishedNow).toBe(true);
    const ended = after(MONDAY, 144);
    expect(sat(99).completedAt).toBe(ended.toISOString());
    expect(sat(99).result?.completedAt).toBe(ended.toISOString());
    expect(m.picks).toHaveBeenCalledWith("user-1", 99, ended);
    // the guarantee counts Monday
    expect(daysOfExams([{ completed_at: sat(99).completedAt! }])).toEqual(["2026-12-14"]);
  });

  it("is dated the same when the list or Start finds it", async () => {
    for (const find of [() => examList("student", pro, THURSDAY), () => start(99, THURSDAY)]) {
      m.sittings = [running(99, MONDAY)];
      await find();
      expect(sat(99).completedAt).toBe(after(MONDAY, 144).toISOString());
    }
  });

  it("gives extra time its full length", async () => {
    m.sittings = [running(99, MONDAY, 2)];
    await sittingState("student", 99, "user-1", after(MONDAY, 277));
    expect(sat(99).completedAt).toBeNull();
    await sittingState("student", 99, "user-1", THURSDAY);
    expect(sat(99).completedAt).toBe(after(MONDAY, 278).toISOString());
  });

  it("ends sooner when parts were handed in early and the break was cut short", async () => {
    m.sittings = [running(99, MONDAY)];
    await submit(99, "rw1", after(MONDAY, 10));
    await submit(99, "rw2", after(MONDAY, 20));
    await endBreak({
      studentId: "student",
      userId: "user-1",
      sittingId: "s99",
      now: after(MONDAY, 23),
    });
    // Math: 70 minutes from 23
    await sittingState("student", 99, "user-1", THURSDAY);
    expect(sat(99).completedAt).toBe(after(MONDAY, 93).toISOString());
  });

  it("left on the break, it counts the whole break", async () => {
    m.sittings = [running(99, MONDAY)];
    await submit(99, "rw1", after(MONDAY, 10));
    await submit(99, "rw2", after(MONDAY, 20));
    await sittingState("student", 99, "user-1", THURSDAY);
    expect(sat(99).completedAt).toBe(after(MONDAY, 100).toISOString());
  });

  it("handed in, it keeps the moment it was handed in", async () => {
    m.sittings = [running(99, MONDAY)];
    await submit(99, "rw1", after(MONDAY, 10));
    await submit(99, "rw2", after(MONDAY, 20));
    await sittingState("student", 99, "user-1", after(MONDAY, 31));
    await submit(99, "m1", after(MONDAY, 50));
    await submit(99, "m2", after(MONDAY, 71));
    expect(sat(99).completedAt).toBe(after(MONDAY, 71).toISOString());
  });
});

describe("the last part handed in twice at the same moment", () => {
  const LAST = after(MONDAY, 71);
  beforeEach(async () => {
    m.sittings = [running(99, MONDAY)];
    await submit(99, "rw1", after(MONDAY, 10));
    await submit(99, "rw2", after(MONDAY, 20));
    await submit(99, "m1", after(MONDAY, 50));
  });

  it("the second one gets the ending too, though the first has not saved the result yet", async () => {
    // the other one has closed the exam, and its result is still on the way
    m.planMeanwhile = () => {
      const { plan } = sat(99);
      const modules = plan.modules.map((p) =>
        p.key === "m2" ? { ...p, endedAt: LAST.toISOString() } : p
      );
      change("s99", { plan: { ...plan, modules, rev: plan.rev + 1 } as SittingPlan });
    };
    const { view } = await submit(99, "m2", LAST);
    expect(view.stage).toBe("done");
    expect(sat(99).completedAt).toBe(LAST.toISOString());
  });

  it("only the first is told it ended the exam, and both show the same result", async () => {
    let first: Awaited<ReturnType<typeof submit>> | null = null;
    m.planMeanwhile = async () => (first = await submit(99, "m2", LAST));
    const second = await submit(99, "m2", after(MONDAY, 71.1));
    expect(first!.finishedNow).toBe(true);
    expect(second.finishedNow).toBe(false);
    expect(second.view).toMatchObject({ stage: "done", result: sat(99).result });
  });
});

describe("the ending's predicted score is the one Progress shows", () => {
  const finishAt = async (form: number, from: string) => {
    m.sittings = [...all(), running(form, from)];
    const now = after(from, 150);
    await sittingState("student", form, "user-1", now);
    const { predicted } = sat(form).result!;
    expect(predicted.after).toBe(progress(now));
    return predicted;
  };

  it("none after two on one day, a score after two on two days", async () => {
    m.sittings = [done(99, "2026-12-14T06:30:00.000Z", 1000)];
    expect(await finishAt(E(1), MONDAY)).toEqual({ before: null, after: null });
    const next = await finishAt(E(2), "2026-12-15T15:00:00.000Z");
    expect(next).toEqual({ before: null, after: sat(E(2)).result!.total });
  });

  it("a left exam found after a later one does not replace the later score", async () => {
    m.sittings = [running(99, MONDAY), done(E(1), "2026-12-16T15:00:00.000Z", 1200)];
    await sittingState("student", 99, "user-1", THURSDAY);
    expect(sat(99).result!.predicted).toEqual({ before: null, after: 1200 });
    expect(progress(THURSDAY)).toBe(1200);
    // and it is compared with the exam before it: there was none
    expect(sat(99).result!.previousTotal).toBeNull();
    // but the first exam's coins were paid with the other one, and are not paid twice
    expect(sat(99).coins).toBe(EXAM_COINS.finished);
  });
});

describe("one exam at a time", () => {
  const TUESDAY = "2026-12-15T15:00:00.000Z";
  const back = { kind: "running", form: E(1), message: expect.stringMatching(/^Exam 1 is still/) };
  beforeEach(() => {
    m.sittings = [done(99, "2026-12-10T15:00:00.000Z", 1000), running(E(1), TUESDAY)];
  });

  it("leads back to the running exam from the next one's page and from Start", async () => {
    const now = after(TUESDAY, 100);
    await expect(startInfo("student", E(2), pro, now)).rejects.toMatchObject(back);
    await expect(start(E(2), now)).rejects.toMatchObject(back);
    expect(all()).toHaveLength(2);
    expect((await examList("student", pro, now)).running).toBe(E(1));
  });

  it("an exam out of time holds back nothing, though nobody has opened it since", async () => {
    await expect(start(E(2), after(TUESDAY, 145))).resolves.toMatchObject({
      view: { stage: "module", form: E(2) },
    });
  });

  it("nor does one whose parts were handed in early, once its own time is over", async () => {
    await submit(E(1), "rw1", after(TUESDAY, 5));
    await submit(E(1), "rw2", after(TUESDAY, 10));
    // Math runs from 20 to 90
    await expect(start(E(2), after(TUESDAY, 89))).rejects.toMatchObject(back);
    await expect(start(E(2), after(TUESDAY, 91))).resolves.toMatchObject({
      view: { form: E(2) },
    });
  });

  it("the placement exam opens as soon as the running one is over", async () => {
    m.sittings = [running(E(1), TUESDAY)];
    await expect(start(99, after(TUESDAY, 100))).rejects.toMatchObject(back);
    await expect(start(99, after(TUESDAY, 145))).resolves.toMatchObject({ view: { form: 99 } });
  });

  it("the same exam started in two tabs at once is one exam, in both", async () => {
    m.sittings = [];
    const now = new Date(TUESDAY);
    m.meanwhile = () => (m.sittings = [running(99, TUESDAY)]);
    await expect(start(99, now)).resolves.toMatchObject({ view: { sittingId: "s99" } });
    expect(all()).toHaveLength(1);
  });

  it("another exam started in another tab at the same moment: this one is taken back", async () => {
    m.sittings = [done(99, "2026-12-10T15:00:00.000Z", 1000)];
    m.meanwhile = () => (m.sittings = [...all(), running(E(3), TUESDAY)]);
    await expect(start(E(1), new Date(TUESDAY))).rejects.toMatchObject({
      kind: "running",
      form: E(3),
    });
    expect(all().map((s) => s.form)).toEqual([99, E(3)]);
  });
});

describe("an exam that ended with no answer in it", () => {
  const rows = (s: SittingRecord, answered: number) =>
    s.plan.modules
      .flatMap((mod) => mod.questionIds.map((question_id) => ({ module: mod.key, question_id })))
      .map((r, position) => ({ ...r, position, answer: position < answered ? "A" : null }));
  // the harder second modules, which a plan takes on as it goes, are read back blank too
  const blank = (s: SittingRecord, answered = 0) =>
    [
      ...rows(s, answered),
      ...["re", "rh"].flatMap((p) => part(p, 27).questionIds),
      ...["me", "mh"].flatMap((p) => part(p, 22).questionIds),
    ].map((r) => (typeof r === "string" ? { question_id: r, answer: null } : r));

  it("is not an exam taken: no score, no homework done, and it can be started again", async () => {
    for (const find of [
      () => sittingState("student", 99, "user-1", THURSDAY),
      () => examList("student", pro, THURSDAY),
    ]) {
      m.sittings = [running(99, MONDAY)];
      m.answers = blank(sat(99));
      await find();
      expect(all()).toEqual([]);
    }
    expect(m.picks).not.toHaveBeenCalled();
    const list = await examList("student", pro, THURSDAY);
    expect(list).toMatchObject({ next: 99, running: null });
  });

  it("Start on it begins it anew", async () => {
    m.sittings = [running(99, MONDAY)];
    m.answers = blank(sat(99));
    const out = await start(99, THURSDAY);
    expect(out).toMatchObject({ finishedNow: false, view: { stage: "module" } });
    expect(sat(99).startedAt).toBe(THURSDAY.toISOString());
  });

  // given on a phone a moment before the laptop handed in: put away at once, they were lost with the whole exam
  it("waits for answers on their way from another device, and then scores it with them", async () => {
    vi.useFakeTimers({ now: new Date(THURSDAY) });
    m.sittings = [running(99, THURSDAY.toISOString())];
    const plan = sat(99).plan;
    const ended = (at: number) => new Date(THURSDAY.getTime() - at).toISOString();
    plan.modules.forEach((mod, i) =>
      Object.assign(mod, { startedAt: ended(9e5), endedAt: ended(4e3 - i) })
    );
    m.answers = blank(sat(99));
    const state = sittingState("student", 99, "user-1", THURSDAY);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(all()).toHaveLength(1);
    m.answers = blank(sat(99), 4);
    await vi.advanceTimersByTimeAsync(1_000);
    expect((await state)?.view.stage).toBe("done");
    expect(sat(99).completedAt).not.toBeNull();
    vi.useRealTimers();
  });

  it("with one answer, or read back short, it is scored as ever", async () => {
    for (const answers of [
      (s: SittingRecord) => blank(s, 1),
      (s: SittingRecord) => blank(s).slice(5),
    ]) {
      m.sittings = [running(99, MONDAY)];
      m.answers = answers(sat(99));
      const state = await sittingState("student", 99, "user-1", THURSDAY);
      expect(state?.view.stage).toBe("done");
      expect(sat(99).completedAt).not.toBeNull();
    }
  });
});
