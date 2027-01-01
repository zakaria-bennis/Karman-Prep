// The day's counts, through the two requests themselves (/api/play/ask and /api/play/work): what a student
// is charged for, and what was tried, which is never given back (src/lib/question-ask/limit.ts).
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const Q = "3f2b6a7e-0c1d-4e5f-8a9b-0c1d2e3f4a5b";
const RUN = "9f2b6a7e-0c1d-4e5f-8a9b-0c1d2e3f4a5b";
const h = vi.hoisted(() => ({ db: null as unknown, model: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/play/server/student-id", () => ({ studentId: async () => "me" }));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => true }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => h.db }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db }));
vi.mock("@/lib/ai/switches", () => ({ aiOn: async () => true }));
vi.mock("@/lib/ai/host", () => ({ aiReady: () => true }));
vi.mock("@/lib/ai/ledger", () => ({ withinCap: async () => true }));
vi.mock("@/lib/ai/ask-json", () => ({
  askJson: h.model,
  askForm: async (asked: unknown) => {
    await h.model(asked);
    return { ok: false, why: "none" };
  },
}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: "free" }) }));
vi.mock("@/lib/bank/skills72-read", () => ({ loadSkill72OfQuestions: async () => new Map() }));
vi.mock("@/lib/student-memory/known", () => ({ knownOf: async () => null }));
vi.mock("@/lib/student-memory/store", () => ({
  userIdOf: async () => null,
  keepNotes: async () => {},
  takeBack: async () => {},
  WORK_ON: "work:",
}));
vi.mock("@/lib/question-ask/doubts", () => ({
  doubted: async () => false,
  rightThingsOn: async () => [],
}));
vi.mock("@/lib/assembler/run-store", () => ({
  getOwnedRun: async () => ({
    id: RUN,
    form: { grading: "instant" },
    completedAt: null,
    snapshots: [
      {
        student: {
          id: Q,
          subject: "math",
          question_text: "What is x if x + 2 = 5?",
          answer_format: "multiple_choice",
          answer_choices: ["1", "3", "5", "7"].map((t, i) => ({
            letter: "ABCD"[i],
            choice_text: t,
          })),
        },
        answer: { correctAnswer: "B", numericTolerance: null },
        review: {
          explanation_text: "Choice B is correct.",
          explanation_per_choice: null,
          desmos_strategy: null,
        },
      },
    ],
  }),
  loadResponses: async () => [{ questionId: Q, studentAnswer: "A", isCorrect: false }],
}));

import { dailyAsks } from "@/lib/question-ask/model";
import { POST as ask } from "./route";
import { POST as work } from "../work/route";

const send = async (post: (req: Request) => Promise<Response>, body: object) =>
  (
    await post(
      new Request("https://karmanprep.com/api/play/ask", {
        method: "POST",
        body: JSON.stringify({ runId: RUN, questionId: Q, ...body }),
      })
    )
  ).json();

beforeEach(() => {
  let next = 1;
  const { client } = memorySupabase({ question_ask_log: [] });
  const from = client.from.bind(client);
  // the table numbers its own rows
  client.from = ((table: string) => {
    const q = from(table as never) as unknown as { insert: (row: object) => unknown };
    const insert = q.insert.bind(q);
    q.insert = (row) => insert({ id: next++, ...row });
    return q;
  }) as never;
  h.db = client;
  // the model is asked, and nothing comes of it
  h.model.mockReset().mockResolvedValue(null);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it.each([
  ["a question", ask, { question: "Why not A?", how: "ask", earlier: [] }, "why"],
  ["a check", work, { picture: "data:image/png;base64,AAAA" }, "unread"],
] as const)(
  "%s that got no answer is given back, and what was tried is counted",
  async (_, post, body, says) => {
    const most = dailyAsks("free") * 3;
    for (let i = 0; i < most; i++) expect((await send(post, body))[says]).toBe("error");
    const calls = h.model.mock.calls.length;
    expect(calls).toBeGreaterThanOrEqual(most);
    expect((await send(post, body))[says]).toBe("limit");
    expect(h.model).toHaveBeenCalledTimes(calls);
  }
);
