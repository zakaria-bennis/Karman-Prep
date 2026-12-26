// Who may ask for a remix, which one they get, and that the answer stays hidden until they have answered.
import { beforeEach, describe, expect, it, vi } from "vitest";

const run = vi.hoisted(() => ({ value: null as unknown, responses: [] as unknown[], on: true }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai/switches", () => ({ aiOn: async () => run.on }));
vi.mock("@/lib/assembler/run-store", () => ({
  getOwnedRun: async () => run.value,
  loadResponses: async () => run.responses,
}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: "pro" }) }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/bank/skills72-read", () => ({
  loadSkill72OfQuestions: async (_: unknown, ids: string[]) =>
    new Map(ids.map((id) => [id, "Linear equations in one variable"])),
}));
vi.mock("@/lib/bank/skills72", () => ({ skill72IdOfName: () => "m-solving-linear-equations" }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({}) }));

import { answerRemix, openRemix, startRemix } from "./remix";
import { isClose, type CloseAnswer } from "@/lib/quiz-session";

/** The answer as graded: a test whose answer was handed back as close fails here. */
function graded<T>(answer: T): Exclude<T, CloseAnswer> {
  if (isClose(answer)) throw new Error("handed back as close");
  return answer as Exclude<T, CloseAnswer>;
}
import type { GivenTry, KeptRemix, Ready, RemixStore, Try } from "./store";

const Q = "11111111-1111-4111-8111-111111111111";
const R = "22222222-2222-4222-8222-222222222222";
const snapshot = {
  student: {
    id: Q,
    subject: "math",
    question_text: "What is $2 + 2$?",
    answer_format: "numeric_entry",
    difficulty_level: 2,
    answer_choices: [],
  },
  answer: { correctAnswer: "4" },
  review: { explanation_text: "Add.", explanation_per_choice: null, desmos_strategy: null },
};
const remix = {
  id: R,
  sourceId: Q,
  skill72: "m-solving-linear-equations",
  question: { ...snapshot.student, id: R, question_text: "What is $3 + 4$?" },
  answer: "0.75",
  alsoRight: ["3/4"],
  explanation: {
    v: 1,
    short: "Add them.",
    steps: [],
    marks: [],
    data: [],
    wrong: {},
    calculator: [],
  },
} as unknown as KeptRemix;

function storeWith(over: Partial<Record<keyof RemixStore, unknown>> = {}) {
  return {
    tries: vi.fn(async (): Promise<GivenTry[]> => []),
    ofSource: vi.fn(async () => ({ ready: [] as Ready[], making: null as string | null })),
    read: vi.fn(async () => remix),
    take: vi.fn(async () => R),
    finish: vi.fn(async () => undefined),
    fail: vi.fn(async () => undefined),
    give: vi.fn(async () => undefined),
    tryOf: vi.fn(async (): Promise<Try | null> => ({ remixId: R, answer: null, correct: null })),
    answer: vi.fn(async () => undefined),
    pull: vi.fn(async () => undefined),
    ...over,
  } as unknown as RemixStore;
}
const ask = { write: vi.fn(async () => null), solve: vi.fn(), judge: vi.fn() };
const start = (store: RemixStore) =>
  startRemix("s1", { runId: R, questionId: Q }, { store, ask: ask as never });

describe("asking for a remix", () => {
  beforeEach(() => {
    run.on = true;
    vi.stubEnv("ANTHROPIC_API_KEY", "k");
    run.value = { id: R, form: { grading: "instant" }, completedAt: null, snapshots: [snapshot] };
    run.responses = [{ questionId: Q, isCorrect: false, studentAnswer: "5" }];
    ask.write.mockClear();
  });

  it("is off until it is switched on", async () => {
    run.on = false;
    expect(await start(storeWith())).toEqual({ state: "off" });
  });

  it("is only for a question this student missed and may read the explanation of", async () => {
    run.responses = [];
    expect(await start(storeWith())).toEqual({ state: "closed" });
    run.responses = [{ questionId: Q, isCorrect: true, studentAnswer: "4" }];
    expect(await start(storeWith())).toEqual({ state: "closed" });
    run.responses = [{ questionId: Q, isCorrect: false, studentAnswer: "5" }];
    // a test still being taken never says which ones were missed
    run.value = { ...(run.value as object), form: { grading: "end" } };
    expect(await start(storeWith())).toEqual({ state: "closed" });
    run.value = null;
    expect(await start(storeWith())).toEqual({ state: "closed" });
  });

  const ready = (id: string, level = 0, slip: string | null = null): Ready => ({ id, slip, level });
  const tried = (remixId: string, correct: boolean | null, level = 0): GivenTry => ({
    remixId,
    answer: correct === null ? null : "4",
    correct,
    level,
  });

  it("gives back the one they have not answered, then one they have not seen, before writing", async () => {
    const waiting = storeWith({
      tries: async () => [tried("old", null)],
      ofSource: async () => ({ ready: [ready("old"), ready("other")], making: null }),
    });
    expect(await start(waiting)).toEqual({ state: "ready", remixId: "old" });
    // no mistake anyone could name
    run.responses = [{ questionId: Q, isCorrect: false, studentAnswer: "73" }];
    const seen = storeWith({
      tries: async () => [tried("old", true)],
      ofSource: async () => ({
        ready: [ready("old"), ready("same"), ready("up", 1)],
        making: null,
      }),
    });
    // right on the last one, so the next is a step harder
    expect(await start(seen)).toEqual({ state: "ready", remixId: "up" });
    expect(seen.give).toHaveBeenCalledWith("s1", "up", Q);
    expect(seen.take).not.toHaveBeenCalled();
  });

  it("writes one for their own mistake when the ones there are were for another", async () => {
    run.responses = [{ questionId: Q, isCorrect: false, studentAnswer: "-4" }];
    const store = storeWith({
      ofSource: async () => ({
        ready: [ready("plain"), ready("twice", 0, "double")],
        making: null,
      }),
    });
    expect((await start(store)).state).toBe("write");
    expect(store.take).toHaveBeenCalledWith(
      "s1",
      expect.objectContaining({ id: Q }),
      expect.objectContaining({ slip: "sign", level: 0 }),
      expect.anything(),
      expect.anything()
    );
    const same = storeWith({
      ofSource: async () => ({ ready: [ready("plain"), ready("minus", 0, "sign")], making: null }),
    });
    expect(await start(same)).toEqual({ state: "ready", remixId: "minus" });
    // past the day's limit, one written for something else still beats none
    const spent = storeWith({
      ofSource: async () => ({ ready: [ready("up", 1), ready("plain")], making: null }),
      take: async () => null,
    });
    expect(await start(spent)).toEqual({ state: "ready", remixId: "plain" });
  });

  it("does not write a second one while the first is being written, nor past the day's limit", async () => {
    const making = storeWith({ ofSource: async () => ({ ready: [], making: "m" }) });
    expect(await start(making)).toEqual({ state: "making" });
    expect(await start(storeWith({ take: async () => null }))).toEqual({ state: "limit" });
    expect(ask.write).not.toHaveBeenCalled();
  });

  it("gives the day's place back when none could be written", async () => {
    const store = storeWith();
    const started = await start(store);
    if (started.state !== "write") throw new Error(started.state);
    expect(await started.write()).toEqual({ state: "error" });
    expect(store.fail).toHaveBeenCalledWith(R);
    expect(store.finish).not.toHaveBeenCalled();
  });
});

describe("answering one", () => {
  it("shows nothing of the answer before it is answered", async () => {
    const open = await openRemix("s1", R, storeWith());
    expect(open?.review).toBeNull();
    expect(JSON.stringify(open)).not.toMatch(/0\.75|Add them/);
  });
  it("is only for the student it was given to", async () => {
    const store = storeWith({ tryOf: async () => null });
    expect(await openRemix("s1", R, store)).toBeNull();
    expect(await answerRemix("s1", R, "3/4", store)).toBeNull();
    expect(store.answer).not.toHaveBeenCalled();
  });
  it("hands back a mixed number, and keeps nothing", async () => {
    const store = storeWith();
    const read = await store.read(R);
    store.read = async () => ({ ...read!, answer: "7/2", alsoRight: ["3.5"] });
    expect(await answerRemix("s1", R, "31/2", store)).toEqual({ close: true });
    expect(store.answer).not.toHaveBeenCalled();
  });
  it("marks every right form right, and keeps the first answer", async () => {
    const store = storeWith();
    expect(graded(await answerRemix("s1", R, "3/4", store))?.isCorrect).toBe(true);
    expect(graded(await answerRemix("s1", R, ".75", store))?.isCorrect).toBe(true);
    expect(graded(await answerRemix("s1", R, "4", store))?.isCorrect).toBe(false);
    const done = storeWith({ tryOf: async () => ({ remixId: R, answer: "4", correct: false }) });
    const again = await answerRemix("s1", R, "3/4", done);
    expect(again).toMatchObject({ isCorrect: false, studentAnswer: "4" });
    expect(done.answer).not.toHaveBeenCalled();
  });
});
