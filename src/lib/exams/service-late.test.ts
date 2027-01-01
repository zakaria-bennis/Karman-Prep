import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ResponseRow, SittingRecord } from "./store";

// The exam's time is the server's, whatever a screen shows or sends: an old page, a submit that
// arrives late. The store is a small one in memory. Invented ids only.
const m = vi.hoisted(() => ({ sitting: null as unknown, rows: [] as unknown[] }));
const rows = () => m.rows as ResponseRow[];
vi.mock("server-only", () => ({}));
vi.mock("@/lib/student-memory/store", () => ({ readNotes: async () => [] }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database in tests");
  },
}));
vi.mock("./store", async (original) => ({
  ...(await original<object>()),
  sittingById: async () => m.sitting,
  findSitting: async () => m.sitting,
  readResponses: async () => m.rows,
  writeResponses: async (_: string, written: ResponseRow[]) => {
    const ids = written.map((r) => r.question_id);
    m.rows = [...rows().filter((r) => !ids.includes(r.question_id)), ...written];
  },
  saveOpenAnswers: async (input: { rows: ResponseRow[] }) => {
    m.rows = [...input.rows];
    return { state: "saved", saved: input.rows.length };
  },
  savePlan: async (_: string, from: { rev: number }, to: object) => {
    m.sitting = { ...(m.sitting as SittingRecord), plan: { ...to, rev: from.rev + 1 } };
    return true;
  },
  skill72Tags: async () => new Map(),
}));
vi.mock("./questions", async (original) => ({
  ...(await original<object>()),
  loadExamQuestions: async () => new Map(),
}));

import { saveAnswers, sittingState, submitModule } from "./service";

const Q1 = "00000000-0000-4000-8000-0000000000a1";
const Q2 = "00000000-0000-4000-8000-0000000000a2";
const STARTED = "2026-12-12T15:00:00.000Z";
/** The first module's 32 minutes are over at 15:32. */
const ENDS = "2026-12-12T15:32:00.000Z";
const at = (time: string) => new Date(`2026-12-12T${time}Z`);

const part = (key: string, over: object = {}) => ({
  key,
  kind: null,
  questionIds: [],
  trialIds: [],
  seconds: 1920,
  startedAt: null,
  endedAt: null,
  ...over,
});
const second = { questionIds: [Q2], trialIds: [] };
const module2 = { easier: second, harder: second };

beforeEach(() => {
  m.rows = [];
  m.sitting = {
    id: "00000000-0000-4000-8000-00000000e001",
    studentId: "student",
    form: 3,
    timeZone: "America/Chicago",
    openedBy: "window",
    startedAt: STARTED,
    plan: {
      version: 1,
      rev: 0,
      form: 3,
      level: "standard",
      accommodation: 1,
      breakEndsAt: null,
      module2: { rw2: module2, m2: module2 },
      modules: [
        part("rw1", { kind: "module1", questionIds: [Q1], startedAt: STARTED }),
        part("rw2"),
        part("m1"),
        part("m2"),
      ],
    },
    completedAt: null,
    result: null,
    coins: 0,
  };
});

const answer = (a: string) => ({
  questionId: Q1,
  answer: a,
  seconds: 30,
  changes: 1,
  flagged: false,
});
const send = (a: string, now: Date) => ({
  studentId: "student",
  userId: null,
  sittingId: "00000000-0000-4000-8000-00000000e001",
  module: "rw1" as const,
  answers: [answer(a)],
  now,
});
const plan = () => (m.sitting as SittingRecord).plan;

describe("an old exam page", () => {
  it("reads the module with the deadline it always had", async () => {
    const state = await sittingState("student", 3, null, at("15:20:00"));
    if (state?.view.stage !== "module") throw new Error("not in a module");
    expect(state.view.module.deadline).toBe(ENDS);
  });

  it("cannot open a closed module again, or change an answer in it", async () => {
    await submitModule(send("A", at("15:10:00")));
    await expect(saveAnswers(send("B", at("15:12:00")))).rejects.toMatchObject({ kind: "late" });
    const { view } = await submitModule(send("B", at("15:12:00")));
    expect(view).toMatchObject({ stage: "module", module: { key: "rw2" } });
    expect(plan().modules[0].endedAt).toBe(at("15:10:00").toISOString());
    expect(rows().find((r) => r.question_id === Q1)?.answer).toBe("A");
  });
});

describe("handed in on another device", () => {
  const given = (a: string, time: string, arrives: string) => ({
    ...send(a, at(arrives)),
    answers: [{ ...answer(a), answeredAt: at(time).toISOString() }],
  });

  it("an answer given here before that counts, though it arrives after", async () => {
    await submitModule(given("A", "15:05:00", "15:10:00"));
    const next = plan().modules[1];
    await expect(saveAnswers(given("B", "15:09:57", "15:10:04"))).rejects.toMatchObject({
      kind: "late",
    });
    expect(rows().find((r) => r.question_id === Q1)?.answer).toBe("B");
    // one given after it does not, and an older one never replaces a newer one
    for (const [a, time] of [
      ["C", "15:10:01"],
      ["D", "15:09:00"],
    ])
      await expect(saveAnswers(given(a, time, "15:12:00"))).rejects.toMatchObject({ kind: "late" });
    expect(rows().find((r) => r.question_id === Q1)?.answer).toBe("B");
    // the module the other device is in keeps its questions, its start and its time
    expect(plan().modules[1]).toEqual(next);
  });

  it("the next module says when this one ended", async () => {
    const { view } = await submitModule(send("A", at("15:10:00")));
    expect(view.ended).toEqual({ rw1: at("15:10:00").toISOString() });
  });
});

describe("a submit that arrives after the time", () => {
  it("keeps the answers saved in time, refuses the late ones, and gives no time back", async () => {
    await saveAnswers(send("A", at("15:31:00")));
    await submitModule(send("B", at("15:40:00")));
    expect(rows().find((r) => r.question_id === Q1)?.answer).toBe("A");
    // the module ended at its deadline, and the next one has been running since then
    expect(plan().modules[0].endedAt).toBe(ENDS);
    expect(plan().modules[1].startedAt).toBe(ENDS);
  });

  it("sent twice, because its reply was lost, closes the module once", async () => {
    await submitModule(send("A", at("15:31:59")));
    const { view } = await submitModule(send("B", at("15:32:04")));
    expect(view).toMatchObject({ stage: "module", module: { key: "rw2" } });
    expect(plan().modules[0].endedAt).toBe(at("15:31:59").toISOString());
    expect(rows().find((r) => r.question_id === Q1)?.answer).toBe("A");
  });
});

describe("a screen that says the time is up", () => {
  const timeUp = (time: string) => submitModule({ ...send("A", at(time)), timeUp: true });

  it("early, because the device's clock was set: the answers are saved and the module goes on", async () => {
    const { view } = await timeUp("15:10:00");
    if (view.stage !== "module") throw new Error("not in a module");
    expect(view.module.key).toBe("rw1");
    expect(plan().modules[0].endedAt).toBeNull();
    expect(rows().find((r) => r.question_id === Q1)?.answer).toBe("A");
    // no more time than it had, however often it is said
    await timeUp("15:20:00");
    const again = await timeUp("15:31:00");
    expect(again.view).toMatchObject({ module: { key: "rw1", deadline: ENDS } });
  });

  it("on time or late: the module closes, at its deadline at the latest", async () => {
    const { view } = await timeUp("15:32:05");
    expect(view).toMatchObject({ module: { key: "rw2" } });
    expect(plan().modules[0].endedAt).toBe(ENDS);
  });

  it("a device clock set back gains nothing: a save after the time is refused", async () => {
    await expect(saveAnswers(send("B", at("15:32:21")))).rejects.toMatchObject({ kind: "late" });
  });

  it("Submit pressed by the student closes the module whenever it is pressed", async () => {
    await submitModule(send("A", at("15:10:00")));
    expect(plan().modules[0].endedAt).toBe(at("15:10:00").toISOString());
  });
});
