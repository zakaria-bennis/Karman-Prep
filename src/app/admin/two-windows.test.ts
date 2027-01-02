// The same words open in two windows: the second save is refused when the first one changed them, and writes
// nothing. The database is in memory, with made-up rows.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "c_admin" }) }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ clerkId: "c_admin", userId: "a" }),
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => m.client }));
vi.mock("@/lib/supabase/queries/admin", () => ({ requireRole: async () => true }));
vi.mock("@/lib/admin/portal/act-log", () => ({ logByClerk: vi.fn() }));
vi.mock("@/lib/supabase/queries/quiz/history", () => ({
  buildSnapshot: (row: object) => ({ ...row }),
  insertHistoryRow: async () => undefined,
}));
vi.mock("./questions/preview/actions", () => ({ rejectPreviewed: vi.fn() }));
import { CHANGED } from "@/lib/admin/changed";
import { actionSaveTextbook } from "./actions";
import { noteApplication } from "./applications/actions";
import { actionEditChart } from "./chart-actions";
import {
  actionUpdateInspectedQuestion,
  actionUpdatePreviewQuestion,
} from "./inspector-edit-actions";

const REFUSED = { ok: false, error: CHANGED };
const ID = "00000000-0000-4000-8000-000000000001";
const OLD = "2026-12-01T00:00:00Z";
let tables: Record<string, Record<string, unknown>[]>;
beforeEach(() => {
  tables = {
    quiz_questions: [
      {
        id: "q",
        question_text: "What is x?",
        hint: null,
        correct_answer: "A",
        explanation_per_choice: { A: "Yes", B: "No" },
        figure_chart_data: { kind: "bar_chart", title: "First", series: [1] },
        updated_at: OLD,
      },
    ],
    answer_choices: ["A", "B"].map((letter) => ({
      question_id: "q",
      letter,
      choice_text: letter,
      choice_table_data: null,
    })),
    node_content: [],
    tutor_applications: [{ id: ID, note: "", updated_at: OLD }],
  };
  m.client = memorySupabase(tables).client;
});
const question = () => tables.quiz_questions[0];

describe("a question", () => {
  const save = (question_text: string, was: string) =>
    actionUpdatePreviewQuestion({ questionId: "q", question_text, was: { question_text: was } });

  it("keeps the first window's words, and says so to the second", async () => {
    expect(await save("What is 2x?", "What is x?")).toEqual({ ok: true });
    expect(await save("What is y?", "What is x?")).toEqual(REFUSED);
    expect(question().question_text).toBe("What is 2x?");
    // opened again, it saves
    expect(await save("What is y?", "What is 2x?")).toEqual({ ok: true });
  });

  it("lets the two windows change different fields, an empty one too", async () => {
    await save("What is 2x?", "What is x?");
    const hint = { questionId: "q", hint: "Divide", was: { hint: "" } };
    expect(await actionUpdateInspectedQuestion(hint)).toEqual({ ok: true });
    expect(question()).toMatchObject({ question_text: "What is 2x?", hint: "Divide" });
  });

  it("looks at each choice, and at all the reasons together, for they are one column", async () => {
    const choice = (letter: "A" | "B", words: string) =>
      actionUpdateInspectedQuestion({
        questionId: "q",
        choices: { [letter]: words },
        was: { choices: { [letter]: letter } },
      });
    expect(await choice("A", "4")).toEqual({ ok: true });
    expect(await choice("B", "5")).toEqual({ ok: true });
    expect(await choice("A", "6")).toEqual(REFUSED);
    expect(tables.answer_choices.map((c) => c.choice_text)).toEqual(["4", "5"]);
    const why = (A: string, B: string) =>
      actionUpdateInspectedQuestion({
        questionId: "q",
        explanations_per_choice: { A, B, C: "", D: "" },
        was: { explanations_per_choice: { B: "No", A: "Yes", C: "", D: "" } },
      });
    expect(await why("Right", "No")).toEqual({ ok: true });
    expect(await why("Yes", "Wrong")).toEqual(REFUSED);
    expect(question().explanation_per_choice).toEqual({ A: "Right", B: "No" });
  });
});

it("a lesson's page, its first text and every one after", async () => {
  expect(await actionSaveTextbook("n", "One", "")).toEqual({ ok: true });
  expect(await actionSaveTextbook("n", "Two", "")).toEqual(REFUSED);
  expect(tables.node_content[0].textbook_content).toBe("One");
  expect(await actionSaveTextbook("n", "One and two", "One")).toEqual({ ok: true });
});

it("a chart", async () => {
  const was = question().figure_chart_data as never;
  const save = (title: string) =>
    actionEditChart({ questionId: "q", chartData: { ...(was as object), title } as never, was });
  expect(await save("Mine")).toEqual({ ok: true });
  expect(await save("Yours")).toEqual(REFUSED);
  expect(question().figure_chart_data).toMatchObject({ title: "Mine" });
});

it("the note on an application", async () => {
  const save = (note: string, was: string) => noteApplication({ id: ID, note, was });
  expect(await save("Called", "")).toMatchObject({ ok: true });
  expect(await save("Good", "")).toEqual(REFUSED);
  expect(tables.tutor_applications[0].note).toBe("Called");
  expect(await save("Called. Good", "Called")).toMatchObject({ ok: true });
});
