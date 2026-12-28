import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkStudentWork, workInput } from "./work";
import type { ReadOutput } from "./read";

const h = vi.hoisted(() => ({
  given: null as unknown,
  taken: { ok: true, left: 5, giveBack: vi.fn() } as unknown,
  take: vi.fn(),
  alert: vi.fn(async () => {}),
  on: true,
  room: true,
  keep: vi.fn(async (..._: unknown[]) => {}),
  takeBack: vi.fn(async (..._: unknown[]) => {}),
}));
vi.mock("@/lib/ai/switches", () => ({ aiOn: async () => h.on }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai/ledger", () => ({ withinCap: async () => h.room }));
vi.mock("@/lib/question-ask/ask", () => ({
  answeredBy: async () => h.given,
  skillAndStudent: async () => ({ skillId: "m-linear-equations-one-variable", userId: "u" }),
}));
vi.mock("@/lib/student-memory/store", () => ({
  WORK_ON: "work:",
  keepNotes: h.keep,
  takeBack: h.takeBack,
}));
vi.mock("@/lib/question-ask/limit", () => ({
  takePaid: async (...a: unknown[]) => {
    h.take(...a);
    return h.taken;
  },
}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: "free" }) }));
vi.mock("@/lib/chat-assistant/alert", () => ({ alertUrgent: h.alert }));

const ID = "11111111-1111-4111-8111-111111111111";
const PICTURE = "data:image/png;base64,AAAA";
const guide = {
  v: 2,
  parts: {},
  wrong: [{ answer: "B", say: "SECRET-WHY" }],
  steps: [
    { math: "4x=22+6=28", say: "Add 6 to both sides." },
    { math: "2x=14", say: "SECRET-STEP" },
  ],
};
const given = (over = {}) => ({
  snap: {
    student: {
      id: ID,
      subject: "math",
      question_text: "If $4x - 6 = 22$, what is the value of $2x$?",
      answer_format: "multiple_choice",
      answer_choices: ["$7$", "$8$", "$14$", "$28$"].map((choice_text, i) => ({
        letter: "ABCD"[i],
        choice_text,
      })),
    },
    answer: { correctAnswer: "C", numericTolerance: null },
    review: { explanation_parts: guide },
  },
  answer: "B",
  correct: false,
  sourceId: ID,
  ...over,
});
const input = (more = {}) => workInput.parse({ questionId: ID, runId: ID, ...more });
const said = (over: Partial<ReadOutput> = {}): ReadOutput => ({
  top: "up",
  pieces: [{ math: "4x=16", from: "writing", sure: true }],
  drawing: null,
  urgent: false,
  ...over,
});

beforeEach(() => {
  h.on = true;
  vi.stubEnv("ANTHROPIC_API_KEY", "a-key");
  h.given = given();
  h.taken = { ok: true, left: 5, giveBack: vi.fn() };
  h.take.mockClear();
  h.alert.mockClear();
  h.keep.mockClear();
  h.takeBack.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("checkStudentWork", () => {
  it("finds the mistake, and the reader is never told the answer or the solution", async () => {
    const read = vi.fn(async (_question: string, _picture: string) => said());
    const r = await checkStudentWork("s", input({ picture: PICTURE }), read);
    expect(r).toMatchObject({
      ok: true,
      found: { pieces: [{ is: "wrong", say: "Add 6 to both sides." }] },
    });
    const told = JSON.stringify(read.mock.calls);
    expect(told).toContain("4x - 6 = 22");
    expect(told).not.toMatch(/SECRET|14|28|"C"/);
  });

  it("is closed for a question still open, a right answer and reading questions; off without the switch", async () => {
    const why = async () => {
      const r = await checkStudentWork("s", input());
      return r.ok ? "ok" : r.why;
    };
    h.given = null;
    expect(await why()).toBe("closed");
    h.given = given({ correct: true });
    expect(await why()).toBe("closed");
    const g = given();
    g.snap.student.subject = "reading";
    h.given = g;
    expect(await why()).toBe("closed");
    h.given = given();
    h.on = false;
    expect(await why()).toBe("off");
  });

  it("calculator work and corrected lines are checked with no reading, so they cost nothing", async () => {
    const read = vi.fn();
    const typed = await checkStudentWork(
      "s",
      input({ calculator: [{ math: "4x+6=22", gone: true }] }),
      read
    );
    expect(typed).toMatchObject({ found: { pieces: [{ is: "wrong", from: "deleted" }] } });
    await checkStudentWork("s", input({ pieces: [{ math: "4x=28", from: "writing" }] }), read);
    expect(read).not.toHaveBeenCalled();
    expect(h.take).not.toHaveBeenCalled();
  });

  it("a day used up, or a reading that failed, still checks the calculator; a failed one is not counted", async () => {
    const work = input({ picture: PICTURE, calculator: [{ math: "4x-6=22", gone: false }] });
    h.taken = { ok: false, why: "limit" };
    expect(await checkStudentWork("s", work, vi.fn())).toMatchObject({
      unread: "limit",
      found: { pieces: [{ is: "right" }] },
    });
    const giveBack = vi.fn();
    h.taken = { ok: true, left: 1, giveBack };
    expect(await checkStudentWork("s", work, async () => null)).toMatchObject({ unread: "error" });
    // past the day's spending: trying again would not help, and it is not counted either
    h.room = false;
    const rests = await checkStudentWork("s", work, async () => null);
    h.room = true;
    expect(rests).toMatchObject({ unread: "away", found: { pieces: [{ is: "right" }] } });
    expect(giveBack).toHaveBeenCalledTimes(2);
    expect(h.take).toHaveBeenLastCalledWith("work:s", expect.any(Number));
  });

  it("a line that may have been misread is never called wrong", async () => {
    const pieces = [{ math: "4x=16", from: "writing" as const, sure: false }];
    const r = await checkStudentWork("s", input({ picture: PICTURE }), async () =>
      said({ pieces })
    );
    expect(r).toMatchObject({ found: { pieces: [{ is: "unsure" }] } });
  });

  it("a lone number is shown only when it is legible and not erased, or is the answer they gave", async () => {
    const piece = (math: string, from: "erased" | "writing", sure: boolean) => ({
      math,
      from,
      sure,
    });
    const read = async () =>
      said({
        pieces: [
          piece("-8", "erased", true),
          piece("4x=28", "erased", true),
          piece("23", "writing", false),
          piece("8", "writing", false),
          piece("28", "writing", true),
        ],
      });
    const r = await checkStudentWork("s", input({ picture: PICTURE }), read);
    expect(r.ok && r.read.map((p) => p.math)).toEqual(["4x=28", "8", "28"]);
  });

  it("words of danger reach a person, and none of them are passed on", async () => {
    const r = await checkStudentWork("s", input({ picture: PICTURE }), async () =>
      said({ urgent: true })
    );
    expect(r).toMatchObject({ read: [], urgent: expect.stringContaining("988") });
    expect(h.alert).toHaveBeenCalledOnce();
    expect(JSON.stringify(h.alert.mock.calls)).not.toContain("4x");
  });

  it("a photo of paper is read beside the lines read before, and one with no math says so", async () => {
    const photo = "data:image/jpeg;base64,/9j/AAAA";
    const pieces = [{ math: "4x-6=22", from: "writing" as const }];
    const r = await checkStudentWork("s", input({ picture: photo, pieces }), async () => said());
    expect(r.ok && r.read.map((p) => p.math)).toEqual(["4x-6=22", "4x=16"]);
    const none = async () => said({ pieces: [] });
    expect(await checkStudentWork("s", input({ picture: photo }), none)).toMatchObject({
      unread: "blank",
      read: [],
    });
  });

  it("a photo that lies on its side is sent back to be turned, and only the upright one counts", async () => {
    const photo = "data:image/jpeg;base64,/9j/AAAA";
    const lies = async () => said({ top: "left", pieces: [] });
    const r = await checkStudentWork("s", input({ picture: photo }), lies);
    expect(r).toEqual({ ok: false, why: "turned", top: "left" });
    expect(h.taken).toMatchObject({ giveBack: expect.any(Function) });
    expect((h.taken as { giveBack: unknown }).giveBack).toHaveBeenCalledOnce();
    expect(h.keep).not.toHaveBeenCalled();
    // writing on the screen is never turned
    const screen = input({ picture: "data:image/png;base64,iVBO" });
    expect((await checkStudentWork("s", screen, async () => said({ top: "left" }))).ok).toBe(true);
  });

  it("where they went wrong is kept as a note, in place of what an earlier check said", async () => {
    await checkStudentWork("s", input({ picture: PICTURE }), async () => said());
    expect(h.takeBack).toHaveBeenCalledWith("u", `work:${ID}`);
    expect(h.keep).toHaveBeenCalledWith("u", "work", `work:${ID}`, [
      {
        skillId: "m-linear-equations-one-variable",
        kind: "mix-up",
        note: "subtracts a number that has to be added",
      },
    ]);
    // the line had been read wrong and is put right: the note goes, and no other takes its place
    h.keep.mockClear();
    await checkStudentWork("s", input({ pieces: [{ math: "4x=28", from: "writing" }] }));
    expect(h.takeBack).toHaveBeenCalledTimes(2);
    expect(h.keep).not.toHaveBeenCalled();
  });

  it("nothing is remembered of a reading that failed, and a note that cannot be kept stops nothing", async () => {
    await checkStudentWork("s", input({ picture: PICTURE }), async () => null);
    expect(h.takeBack).not.toHaveBeenCalled();
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.keep.mockRejectedValueOnce(new Error("down"));
    expect(
      await checkStudentWork("s", input({ picture: PICTURE }), async () => said())
    ).toMatchObject({ ok: true, found: { pieces: [{ is: "wrong" }] } });
  });

  it("takes only a picture it was sent, never an address", () => {
    expect(workInput.safeParse({ questionId: ID, picture: "https://a.b/c.png" }).success).toBe(
      false
    );
  });
});
