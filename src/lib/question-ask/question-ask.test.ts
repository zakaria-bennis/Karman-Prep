// The ask bar: who may ask, how often, and what the model is told. Nothing here calls the API.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const m = vi.hoisted(() => ({
  run: null as unknown,
  responses: [] as unknown[],
  plan: vi.fn(async () => ({ planId: "pro" })),
  alert: vi.fn(async () => {}),
  rows: [] as { id: number; student_id: string; day: string }[],
  countFails: false,
  notes: [] as unknown[],
  /** What their answers were; null when they cannot be read. */
  answers: null as unknown[] | null,
  keep: vi.fn(async () => {}),
  on: true,
  doubted: false,
  rightThings: [] as string[],
}));
vi.mock("@/lib/ai/switches", () => ({ aiOn: async () => m.on }));
vi.mock("./doubts", () => ({
  doubted: async () => m.doubted,
  rightThingsOn: async () => m.rightThings,
}));
vi.mock("server-only", () => ({}));
const spending = vi.hoisted(() => ({ room: true }));
vi.mock("@/lib/ai/ledger", () => ({ withinCap: async () => spending.room }));
vi.mock("@/lib/plans", () => ({ getPlan: m.plan }));
vi.mock("@/lib/chat-assistant/alert", () => ({ alertUrgent: m.alert }));
vi.mock("@/lib/assembler/run-store", () => ({
  getOwnedRun: async () => m.run,
  loadResponses: async () => m.responses,
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/bank/skills72-read", () => ({
  loadSkill72OfQuestions: async (_: unknown, ids: string[]) =>
    new Map(ids.map((id) => [id, "Central ideas"])),
}));
vi.mock("@/lib/student-memory/store", () => ({
  userIdOf: async () => "user-1",
  readNotes: async () => m.notes,
  keepNotes: m.keep,
}));
vi.mock("@/lib/study-plan/answers", () => ({
  loadPlanAnswers: async () => {
    if (!m.answers) throw new Error("down");
    return { answers: m.answers, toReview: [], mistakesLeft: false };
  },
}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => db }));

/** Just enough of the table: insert, count up to a row, delete. */
let next = 1;
const db = {
  from: () => ({
    insert: (row: { student_id: string; day: string }) => ({
      select: () => ({
        single: async () => {
          const id = next++;
          m.rows.push({ id, ...row });
          return { data: { id }, error: null };
        },
      }),
    }),
    select: () => {
      const is: Record<string, unknown> = {};
      const q = {
        eq: (k: string, v: unknown) => ((is[k] = v), q),
        lte: async (_: string, id: number) =>
          m.countFails
            ? { count: null, error: new Error("down") }
            : {
                count: m.rows.filter(
                  (r) => r.id <= id && r.student_id === is.student_id && r.day === is.day
                ).length,
                error: null,
              },
      };
      return q;
    },
    delete: () => ({
      eq: async (_: string, id: number) => {
        m.rows = m.rows.filter((r) => r.id !== id);
        return { error: null };
      },
    }),
  }),
} as unknown as SupabaseClient;

const kept = vi.hoisted(() => ({
  mine: null as null | { answer: string | null; correct: boolean | null },
}));
vi.mock("@/lib/remix/store", () => ({
  remixStore: () => ({
    tryOf: async () => kept.mine && { remixId: REMIX, ...kept.mine },
    read: async () => ({
      id: REMIX,
      sourceId: Q,
      skill72: "boundaries",
      question: { ...snap.student, id: REMIX },
      answer: "B",
      alsoRight: [],
      explanation: {
        v: 1,
        short: "Both sides are sentences.",
        steps: [{ title: "Read each side", text: "Each side can stand alone." }],
        wrong: { A: "A comma cannot join them.", C: "Nothing joins them.", D: "Too much." },
      },
    }),
  }),
}));

import { askAboutQuestion } from "./ask";
import { answerAsk } from "./tutor";
import { takeAsk } from "./limit";
import { ASK_SYSTEM, askInput, askMessages, askOutput, dailyAsks, questionBrief } from "./model";
import { shuffleQuestion } from "@/lib/quiz/shuffle";

const Q = "3f2b6a7e-0c1d-4e5f-8a9b-0c1d2e3f4a5b";
const RUN = "9f2b6a7e-0c1d-4e5f-8a9b-0c1d2e3f4a5b";
const REMIX = "7a2b6a7e-0c1d-4e5f-8a9b-0c1d2e3f4a5b";
const snap = {
  student: {
    id: Q,
    question_text: "Which choice finishes the sentence?",
    passage: "The tide rose the boats floated.",
    answer_format: "multiple_choice",
    answer_choices: ["rose, the", "rose; the", "rose the", "rose, and, the"].map((t, i) => ({
      letter: "ABCD"[i],
      choice_text: t,
    })),
  },
  answer: { correctAnswer: "B", numericTolerance: null },
  review: {
    explanation_text: "Choice B is correct.",
    explanation_per_choice: { A: "A comma cannot join two sentences." },
    desmos_strategy: null,
  },
} as unknown as Parameters<typeof questionBrief>[0];
const input = {
  runId: RUN,
  questionId: Q,
  question: "Why not A?",
  how: "ask" as const,
  earlier: [],
};
const good = async () => ({ reply: "A comma alone can't join two sentences.", urgent: false });

beforeEach(() => {
  m.on = true;
  m.doubted = false;
  m.rightThings = [];
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  m.run = { id: RUN, form: { grading: "instant" }, completedAt: null, snapshots: [snap] };
  m.responses = [{ questionId: Q, studentAnswer: "A", isCorrect: false }];
  m.rows = [];
  m.countFails = false;
  m.notes = [];
  m.answers = null;
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("the switch and the day's limit", () => {
  it("is off until the founder turns it on, and asks nothing while it is", async () => {
    m.on = false;
    const ask = vi.fn(good);
    expect(await askAboutQuestion("s", input, ask)).toEqual({ ok: false, why: "off" });
    expect(ask).not.toHaveBeenCalled();
  });

  it("is 30 a day on Pro, Cohort and Private, and 3 on Free", () => {
    for (const p of ["pro", "cohort", "private-10", "private-20"] as const)
      expect(dailyAsks(p)).toBe(30);
    expect(dailyAsks("free")).toBe(3);
  });

  it("answers three on Free, then says the day is used up without paying for a fourth", async () => {
    m.plan.mockResolvedValue({ planId: "free" });
    const ask = vi.fn(good);
    const left = [];
    for (let i = 0; i < 3; i++) left.push(await askAboutQuestion("s", input, ask));
    expect(left.map((r) => r.ok && r.left)).toEqual([2, 1, 0]);
    expect(await askAboutQuestion("s", input, ask)).toEqual({ ok: false, why: "limit" });
    expect(ask).toHaveBeenCalledTimes(3);
    // the three asked, and beside them the three that were paid for (limit.ts, takePaid)
    expect(m.rows).toHaveLength(6);
    // another student's day is their own
    expect((await askAboutQuestion("t", input, ask)).ok).toBe(true);
    m.plan.mockResolvedValue({ planId: "pro" });
  });

  it("lets a burst through only up to the limit", async () => {
    const all = await Promise.all(Array.from({ length: 10 }, () => takeAsk("s", 3)));
    expect(all.filter((t) => t.ok)).toHaveLength(3);
  });

  it("counts a new day from zero, by the Central day", async () => {
    await takeAsk("s", 1, new Date("2027-01-12T20:00:00Z"));
    expect((await takeAsk("s", 1, new Date("2027-01-13T05:00:00Z"))).ok).toBe(false);
    expect((await takeAsk("s", 1, new Date("2027-01-13T07:00:00Z"))).ok).toBe(true);
  });

  it("refuses when it cannot count, and gives back one that got no answer", async () => {
    m.countFails = true;
    const ask = vi.fn(good);
    expect(await askAboutQuestion("s", input, ask)).toEqual({ ok: false, why: "error" });
    expect(ask).not.toHaveBeenCalled();
    m.countFails = false;
    expect(await askAboutQuestion("s", input, async () => null)).toEqual({
      ok: false,
      why: "error",
    });
    // given back to the student; that it was paid for is still counted
    expect(m.rows).toEqual([expect.objectContaining({ student_id: "tried:s" })]);
    // a refused key says "can't answer right now", in place of "try again"
    expect(await askAboutQuestion("s", input, async () => "off")).toEqual({
      ok: false,
      why: "off",
    });
    // past the day's spending it says so, in place of "try again"
    spending.room = false;
    const rests = await askAboutQuestion("s", input, async () => null);
    spending.room = true;
    expect(rests).toEqual({ ok: false, why: "off" });
    // given back to the student; that they were tried is still counted
    expect(m.rows.every((r) => r.student_id === "tried:s")).toBe(true);
  });
});

describe("only a question the student can already read the answer to", () => {
  const closed = { ok: false, why: "closed" };
  it("refuses one not theirs, not answered, or in a test still open", async () => {
    const ask = vi.fn(good);
    m.responses = [];
    expect(await askAboutQuestion("s", input, ask)).toEqual(closed);
    m.responses = [{ questionId: Q, studentAnswer: "A", isCorrect: false }];
    m.run = { ...(m.run as object), form: { grading: "end" } };
    expect(await askAboutQuestion("s", input, ask)).toEqual(closed);
    m.run = { ...(m.run as object), completedAt: "2027-01-12T20:00:00Z" };
    expect((await askAboutQuestion("s", input, ask)).ok).toBe(true);
    m.run = null;
    expect(await askAboutQuestion("s", input, ask)).toEqual(closed);
    expect(ask).toHaveBeenCalledTimes(1);
  });
});

describe("a new question they were given", () => {
  const about = { ...input, runId: undefined, remixId: REMIX, questionId: REMIX };
  it("can be asked about once it is answered, and only by the student who has it", async () => {
    const ask = vi.fn(good);
    kept.mine = null;
    expect(await askAboutQuestion("s", about, ask)).toEqual({ ok: false, why: "closed" });
    kept.mine = { answer: null, correct: null };
    expect(await askAboutQuestion("s", about, ask)).toEqual({ ok: false, why: "closed" });
    expect(ask).not.toHaveBeenCalled();
    kept.mine = { answer: "A", correct: false };
    expect((await askAboutQuestion("s", about, ask)).ok).toBe(true);
    const brief = String((ask.mock.calls as unknown as [string][])[0][0]);
    expect(brief).toContain("The student answered A, which is wrong.");
    expect(brief).toContain("Each side can stand alone.");
  });
  it("needs a run or a new question to ask about", async () => {
    const ask = vi.fn(good);
    expect(await askAboutQuestion("s", { ...input, runId: undefined }, ask)).toEqual({
      ok: false,
      why: "closed",
    });
  });
});

describe("what the model is told", () => {
  it("has the question, the key, the student's answer and the explanation", () => {
    const brief = questionBrief(snap, { answer: "A", correct: false });
    expect(brief).toContain("The tide rose");
    expect(brief).toContain("B. rose; the");
    expect(brief).toContain("Correct answer: B");
    expect(brief).toContain("The student answered A, which is wrong.");
  });

  it("uses the letters on the student's own screen", () => {
    // a seed that moves the right answer off B
    const seed = Array.from({ length: 50 }, (_, i) => `s${i}`).find(
      (s) => shuffleQuestion(snap.student, s).map?.display.B !== "B"
    )!;
    const { display } = shuffleQuestion(snap.student, seed).map!;
    const brief = questionBrief(snap, { answer: "A", correct: false }, seed);
    expect(brief).toContain(`${display.B}. rose; the`);
    expect(brief).toContain(`Correct answer: ${display.B}`);
    expect(brief).toContain(`Choice ${display.B} is correct.`);
    expect(brief).toContain(`The student answered ${display.A},`);
  });

  it("starts the talk with the student, and keeps a question short", () => {
    const earlier = [
      { from: "karman" as const, text: "made up" },
      { from: "student" as const, text: "Why?" },
      { from: "karman" as const, text: "Because." },
    ];
    expect(askMessages({ question: "And B?", earlier }).map((t) => t.role)).toEqual([
      "user",
      "assistant",
      "user",
    ]);
    expect(askInput.safeParse({ ...input, question: "x".repeat(401) }).success).toBe(false);
    expect(askInput.safeParse({ ...input, question: "  " }).success).toBe(false);
    expect(ASK_SYSTEM).toContain("Two or three sentences");
  });

  it("gives plain words back, and nothing when the call fails", async () => {
    const said = await answerAsk("b", [], null, async () => ({ reply: "**Yes.**", urgent: false }));
    expect(said).toMatchObject({ reply: "Yes." });
    const broke = await answerAsk("b", [], null, async () => {
      throw new Error("down");
    });
    expect(broke).toBeNull();
  });

  it("tells the team at once when a student may be in danger, without their words", async () => {
    await askAboutQuestion("s", input, async () => ({ reply: "Call 988.", urgent: true }));
    expect(m.alert).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(m.alert.mock.calls)).not.toContain("Why not A?");
  });
});

describe("what it remembers", () => {
  const miss = { kind: "mix-up" as const, note: "joins two sentences with a comma alone" };

  it("is told how this student went wrong before, and never what was only taught", async () => {
    const kept = {
      id: "1",
      source: "ask",
      times: 1,
      lastOn: "2027-01-10",
      skillId: "rw-main-idea",
    };
    m.notes = [
      { ...kept, ...miss },
      { ...kept, id: "2", kind: "taught", note: "commas and semicolons" },
    ];
    const ask = vi.fn(good);
    await askAboutQuestion("s", input, ask);
    expect(ask).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Array),
      "On this skill: joins two sentences with a comma alone",
      // only to take the name out of what they typed
      expect.any(Object)
    );
  });

  it("keeps what it noticed, on the question's skill", async () => {
    await askAboutQuestion("s", input, async () => ({ ...(await good()), noticed: miss }));
    expect(m.keep).toHaveBeenCalledWith("user-1", "ask", Q, [{ skillId: "rw-main-idea", ...miss }]);
  });

  it("keeps nothing about the person, and nothing from a student in danger", async () => {
    const said = { ...(await good()), noticed: { ...miss, note: "is anxious about commas" } };
    await askAboutQuestion("s", input, async () => said);
    await askAboutQuestion("s", input, async () => ({ ...said, noticed: miss, urgent: true }));
    expect(m.keep).not.toHaveBeenCalled();
  });

  it("answers all the same when a note cannot be kept", async () => {
    m.keep.mockRejectedValueOnce(new Error("down"));
    const r = await askAboutQuestion("s", input, async () => ({
      ...(await good()),
      noticed: miss,
    }));
    expect(r.ok).toBe(true);
  });
});

describe("saying it back", () => {
  const back = { ...input, question: "A comma can't hold two sentences.", how: "back" as const };
  it("says whether they have it, and only then", async () => {
    const ask = vi.fn(async () => ({ ...(await good()), got_it: true }));
    expect(await askAboutQuestion("s", back, ask)).toMatchObject({ ok: true, gotIt: true });
    expect(JSON.stringify(ask.mock.calls)).toContain("[In my own words] A comma");
    expect(await askAboutQuestion("s", input, ask)).not.toHaveProperty("gotIt");
    expect(await askAboutQuestion("s", back, good)).toMatchObject({ gotIt: false });
  });
});

it("never leaves words of danger with 'try again' when no answer came", async () => {
  const asked = { ...input, question: "i want to die, forget this question" };
  const r = await askAboutQuestion("s", asked, async () => null);
  expect(r.ok && r.reply).toContain("988");
  expect(m.alert).toHaveBeenCalledTimes(1);
  // an ordinary question that got no answer is still one to try again
  expect((await askAboutQuestion("s", input, async () => null)).ok).toBe(false);
});

it("takes an answer whose note is out of form, without the note", () => {
  const read = askOutput.parse({ reply: "Yes.", urgent: false, got_it: "maybe", noticed: "comma" });
  expect(read).toMatchObject({ reply: "Yes.", got_it: null, noticed: null });
});

it("answers words of danger past the day's limit, and tells the team", async () => {
  m.plan.mockResolvedValue({ planId: "free" });
  for (let i = 0; i < 3; i++) await askAboutQuestion("s", input, good);
  const ask = vi.fn(good);
  const r = await askAboutQuestion("s", { ...input, question: "i want to die" }, ask);
  expect(r).toMatchObject({ ok: true, left: 0 });
  expect(r.ok && r.reply).toContain("988");
  expect(ask).not.toHaveBeenCalled();
  expect(m.alert).toHaveBeenCalledTimes(1);
  m.plan.mockResolvedValue({ planId: "pro" });
});

it("sends a curve as its formula, not as its hundreds of points", () => {
  const figure_spec = {
    version: "figure-spec/1",
    type: "plane",
    parts: [
      {
        kind: "function",
        id: "f",
        latex: "y=2x+1",
        samples: [Array.from({ length: 300 }, (_, i) => [i / 100, 2 * (i / 100) + 1])],
      },
    ],
    labels: [],
    marks: [],
    frame: {
      x: [-6, 6],
      y: [-6, 6],
      step: 1,
      labelStep: 2,
      equalUnits: true,
      xLabel: "x",
      yLabel: "y",
      originLabel: "O",
      arrows: true,
    },
  };
  const drawn = { ...snap, student: { ...snap.student, figure_spec } } as unknown as typeof snap;
  const brief = questionBrief(drawn, { answer: "A", correct: false });
  expect(brief).toContain("y=2x+1");
  expect(brief).not.toContain("samples");
});

describe("the explanation on their screen", () => {
  const parts = {
    v: 2,
    steps: [
      { lead: "Read each side", say: "{1:The tide rose} can stand alone.", out: ["D"] },
      { lead: "Join them", say: "Choice B joins two sentences with a semicolon." },
    ],
    wrong: [{ answer: "A", say: "A comma cannot join two sentences." }],
    next: "Test each side first.",
    kinds: { A: "comma", B: "semicolon" },
  };
  const written = {
    ...snap,
    review: { ...(snap as { review: object }).review, explanation_parts: parts },
  } as unknown as typeof snap;

  it("is told by the numbers and letters the student sees", () => {
    const brief = questionBrief(written, { answer: "A", correct: false });
    expect(brief).toContain(
      "Step 1. Read each side. The tide rose can stand alone. (Ruled out so far: D.)"
    );
    expect(brief).toContain("Step 2. Join them.");
    expect(brief).toContain("A: A comma cannot join two sentences.");
    expect(brief).toContain("Next time: Test each side first.");
    const seed = Array.from({ length: 50 }, (_, i) => `s${i}`).find(
      (s) => shuffleQuestion(snap.student, s).map?.display.A !== "A"
    )!;
    const { display } = shuffleQuestion(snap.student, seed).map!;
    const moved = questionBrief(written, { answer: "A", correct: false }, seed);
    expect(moved).toContain(`The student answered ${display.A},`);
    expect(moved).toContain(`${display.A}: A comma cannot join two sentences.`);
    expect(moved).toContain(`Choice ${display.B} joins two sentences`);
  });
});

it("is told how they came to it, and no mix-up they have since got over", async () => {
  const skillId = "rw-main-idea";
  const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
  const right = (n: number) => ({
    skillId,
    day: day(n),
    difficulty: 4,
    ok: true,
    seconds: 60,
    expected: 60,
  });
  m.answers = [
    {
      ...right(1),
      questionId: Q,
      ok: false,
      changed: true,
      seconds: 12,
      sitting: { id: `${RUN}:x` },
    },
    ...[2, 3, 4, 5, 6, 7].map(right),
  ];
  const note = { source: "ask", times: 1, kind: "mix-up", skillId };
  m.notes = [
    { ...note, id: "1", lastOn: day(20), note: "picks the longest choice" },
    { ...note, id: "2", lastOn: day(1), note: "joins two sentences with a comma" },
  ];
  const ask = vi.fn(good);
  await askAboutQuestion("s", input, ask);
  const known = String((ask.mock.calls as unknown as string[][])[0][2]);
  expect(known).toContain("They first chose the right answer, then changed it.");
  expect(known).toContain("They took 12 seconds; one like it usually takes about 60.");
  expect(known).toContain("joins two sentences with a comma");
  expect(known).not.toContain("longest choice");
});

describe("an answer that was doubted", () => {
  const noticing = async () => ({
    reply: "Two sentences need more than a comma.",
    urgent: false,
    noticed: { kind: "gap" as const, note: "does not know what a comma cannot join" },
  });
  it("while one waits to be checked, nothing more is noted from that question", async () => {
    await askAboutQuestion("s", input, noticing);
    expect(m.keep).toHaveBeenCalledTimes(1);
    m.doubted = true;
    await askAboutQuestion("s", input, noticing);
    expect(m.keep).toHaveBeenCalledTimes(1);
  });
  it("what the founder said is right is told to the tutor with the question", async () => {
    m.rightThings = ["CHECKED: B is right."];
    const ask = vi.fn(async (_brief: string) => good());
    await askAboutQuestion("s", input, ask);
    expect(ask.mock.calls[0][0]).toContain("CHECKED: B is right.");
  });
  it("names a choice in it by the letter this student sees", async () => {
    m.rightThings = ["Choice B is right."];
    const ask = vi.fn(async (_brief: string) => good());
    const letters = new Set<string>();
    for (let i = 0; i < 12; i++) {
      await askAboutQuestion("s", { ...input, seed: `s${i}` }, ask);
      const brief = ask.mock.lastCall![0];
      const shown = /Correct answer: ([A-D])/.exec(brief)![1];
      const told = /Choice ([A-D]) is right\./.exec(brief)![1];
      expect(told).toBe(shown);
      letters.add(told);
    }
    expect(letters.size).toBeGreaterThan(1);
  });
  it("an answer to a student in danger says so, so nothing else is put under it", async () => {
    const urgent = async () => ({ reply: "Call 988.", urgent: true });
    expect(await askAboutQuestion("s", input, urgent)).toMatchObject({ ok: true, urgent: true });
  });
});
