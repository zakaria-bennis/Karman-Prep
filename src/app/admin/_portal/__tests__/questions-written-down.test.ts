// What the question tools write in the founder's log: whatever changes what students get is one line, a press that
// changed nothing is none, and Today's done list shows none of it. The database is in memory, with made-up rows.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({
  client: null as unknown,
  soft: vi.fn(),
  exam: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "c_admin" }) }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ clerkId: "c_admin", userId: ADMIN }),
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/supabase/queries/admin", async (real) => ({
  ...(await real<object>()),
  requireRole: async () => true,
}));
vi.mock("@/lib/supabase/queries/quiz/rejected", () => ({
  softRejectQuestion: m.soft,
  restoreRejectedQuestion: async () => ({ restored: true, restoredQuestionId: Q }),
  hardDeleteRejectedQuestion: vi.fn(),
}));
vi.mock("@/lib/supabase/queries/quiz/history", () => ({
  buildSnapshot: (row: object) => ({ ...row, choices: [] }),
  insertHistoryRow: async () => undefined,
}));
import { didSince } from "@/lib/admin/portal/activity";
import * as bank from "../../actions";
import { actionApproveChart, actionEditChart, actionRejectChart } from "../../chart-actions";
import * as inspect from "../../inspector-actions";
import {
  actionRestoreQuestionVersion,
  actionUpdateInspectedQuestion,
} from "../../inspector-edit-actions";
import { acceptImported } from "../../questions/review/actions";

const Q = "55555555-5555-4555-8555-555555555555";
const Q2 = "66666666-6666-4666-8666-666666666666";
const ADMIN = "11111111-1111-4111-8111-111111111111";
const LESSON = "ma-00";
const chart = { kind: "bar_chart", series: [{}] } as never;
let tables: Record<string, Record<string, unknown>[]>;
const question = (id: string) => ({
  id,
  import_status: "ok",
  correct_answer: "A",
  answer_format: "multiple_choice",
  figure_chart_data: {},
});
beforeEach(() => {
  m.soft.mockReset().mockResolvedValue({ rejected: true });
  tables = {
    users: [{ id: ADMIN, clerk_id: "c_admin" }],
    admin_activity: [],
    quiz_questions: [question(Q), question(Q2)],
    answer_choices: [],
    exam_form_items: [],
    question_findings: [
      {
        id: "f1",
        question_id: Q,
        code: "likely_wrong",
        detail: { pro_answer: "B" },
        resolved_at: null,
      },
    ],
    question_history: [
      { id: "h1", question_id: Q, before_state: { import_status: "needs_review", choices: [] } },
    ],
  };
  m.client = memorySupabase(tables).client;
});
const wrote = () => tables.admin_activity.map((l) => [l.action, l.subject, l.words]);
const status = (id: string) => tables.quiz_questions.find((q) => q.id === id)!.import_status;

describe("one line for each act", () => {
  const one = `question:${Q}`;
  const ids = { questionIds: [Q, Q2] };
  const ACTS: [string, () => Promise<unknown>, string[]][] = [
    [
      "approve",
      () => bank.actionApproveQuestion(Q),
      ["questions accepted", one, "Approved a question"],
    ],
    [
      "approve many",
      () => bank.actionBulkApproveQuestions([Q, Q2]),
      ["questions accepted", "question:many", "Approved 2 questions"],
    ],
    [
      "flag",
      () => bank.actionFlagQuestion(Q, " Two right answers "),
      ["questions held back", one, "Flagged a question. Why: Two right answers"],
    ],
    [
      "restore",
      () => bank.actionRestoreRejectedQuestion(Q2),
      ["questions accepted", one, "Put a rejected question back in the bank"],
    ],
    [
      "lesson delete",
      () => bank.actionDeleteQuestion(Q, LESSON),
      ["question deleted", one, "Rejected 1 question"],
    ],
    [
      "level",
      () => bank.actionUpdateQuestionDifficultyLevel(Q, 6),
      ["question edited", one, "Changed a question’s level to 6"],
    ],
    [
      "another order",
      () => bank.actionReorderQuestions([Q2, Q], LESSON),
      ["lesson changed", `lesson:${LESSON}`, "Put a lesson’s questions in another order"],
    ],
    [
      "a question added",
      () =>
        bank.actionAddQuestion({
          node_id: LESSON,
          subject: "math",
          topic_cluster: "Made up",
          question_type: "math_computation",
          difficulty: "advanced",
          difficulty_level: 5,
          numeric_tolerance: null,
          explanation_per_choice: null,
          hint: null,
          desmos_strategy: null,
          question_text: "An invented question",
          answer_format: "numeric_entry",
          correct_answer: "4",
          explanation_text: "An invented reason",
          choices: [],
        } as never),
      ["lesson changed", `lesson:${LESSON}`, "Added a question to a lesson"],
    ],
    [
      "make live",
      () => inspect.actionAcceptInspectedQuestion({ questionId: Q }),
      ["questions accepted", one, "Made a question live"],
    ],
    [
      "make many live",
      () => inspect.actionBulkAcceptQuestions(ids),
      ["questions accepted", "question:many", "Made 2 questions live"],
    ],
    [
      "hold back",
      () => inspect.actionFlagInspectedQuestion({ questionId: Q }),
      ["questions held back", one, "Held back 1 question"],
    ],
    [
      "hold many back",
      () => inspect.actionBulkFlagQuestions(ids),
      ["questions held back", "question:many", "Held back 2 questions"],
    ],
    [
      "the suggested answer",
      () => inspect.actionApplySuggestedFix({ findingId: "f1" }),
      ["question edited", one, "Changed a question’s right answer from A to B"],
    ],
    [
      "picture off",
      () => inspect.actionRemoveInspectedQuestionImage(Q),
      ["question edited", one, "Took the picture off a question"],
    ],
    [
      "edit",
      () => actionUpdateInspectedQuestion({ questionId: Q, hint: "Look again", was: {} }),
      ["question edited", one, "Edited a question"],
    ],
    [
      "edit the answer",
      () =>
        actionUpdateInspectedQuestion({
          questionId: Q,
          correct_answer: "C",
          was: { correct_answer: "A" },
        }),
      ["question edited", one, "Edited a question and its right answer"],
    ],
    [
      "edit taken back",
      () => actionRestoreQuestionVersion({ questionId: Q, historyId: "h1" }),
      ["question edited", one, "Took an edit to a question back"],
    ],
    [
      "chart approved",
      () => actionApproveChart({ questionId: Q }),
      ["chart changed", one, "Turned a question’s picture into a chart"],
    ],
    [
      "chart edited",
      () => actionEditChart({ questionId: Q, chartData: chart, was: {} as never }),
      ["chart changed", one, "Edited a question’s chart"],
    ],
    [
      "chart rejected",
      () => actionRejectChart({ questionId: Q }),
      ["chart changed", one, "Took a question back to its picture"],
    ],
  ];
  it.each(ACTS)("%s", async (_name, act, line) => {
    await act();
    expect(wrote()).toEqual([line]);
    expect(tables.admin_activity[0].admin_id).toBe(ADMIN);
    // kept to be looked up; nothing here waited on him (the database itself writes the time)
    tables.admin_activity[0].at = new Date().toISOString();
    expect(await didSince("2000-01-01T00:00:00Z")).toEqual([]);
  });
});

describe("a question in a practice exam stays live", () => {
  beforeEach(() => void tables.exam_form_items.push({ question_id: Q }));

  it.each([
    ["flag", () => bank.actionFlagQuestion(Q, "Odd")],
    ["hold back", () => inspect.actionFlagInspectedQuestion({ questionId: Q })],
    ["lesson delete", () => bank.actionDeleteQuestion(Q, LESSON)],
  ])("%s says so, and writes nothing", async (_name, act) => {
    expect((await act()).say).toMatch(/^It stays\. It is in a practice exam/);
    expect(status(Q)).toBe("ok");
    expect(m.soft).not.toHaveBeenCalled();
    expect(wrote()).toEqual([]);
  });

  it("holds back the others of several", async () => {
    const r = await inspect.actionBulkFlagQuestions({ questionIds: [Q, Q2] });
    expect(r.held).toEqual([Q2]);
    expect([status(Q), status(Q2)]).toEqual(["ok", "needs_review"]);
    expect(wrote()).toEqual([["questions held back", `question:${Q2}`, "Held back 1 question"]]);
  });

  it("an edit taken back does not take it from students, whatever it was when the edit was made", async () => {
    await actionRestoreQuestionVersion({ questionId: Q, historyId: "h1" });
    expect(status(Q)).toBe("ok");
  });
});

it("the lesson page archives a question students have answered, which the database will not delete", async () => {
  m.soft.mockRejectedValue({ code: "23503", message: "still referenced" });
  const r = await bank.actionDeleteQuestion(Q, LESSON);
  expect(r).toMatchObject({ done: [Q], archived: 1 });
  expect(tables.quiz_questions[0].archived_at).toEqual(expect.any(String));
  expect(wrote()).toEqual([["question deleted", `question:${Q}`, "Archived 1 question"]]);
});

it("an accepted question never lands in a lesson that is not there", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  tables.quiz_questions[0].import_status = "needs_review";
  expect(await acceptImported({ id: Q, nodeId: "rw-99" })).toMatchObject({ ok: false });
  expect(status(Q)).toBe("needs_review");
  expect(wrote()).toEqual([]);
});
