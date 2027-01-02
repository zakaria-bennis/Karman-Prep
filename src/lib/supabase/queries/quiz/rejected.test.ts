// A rejected question goes back in the bank as it was. The made-up database refuses what the real one refuses: a value
// for is_live, which it works out by itself. That refused every "Restore to bank" (blind test, 2027-01-01).
import { beforeEach, expect, it, vi } from "vitest";
import { fakeSupabase } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
import { restoreRejectedQuestion, softRejectQuestion } from "./rejected";

const QUESTION = { id: "q1", question_text: "What is x?", correct_answer: "A", is_live: true };
const CHOICE = { letter: "A", choice_text: "4", raw_choice_text: "4", is_correct: true };
const SKILL = { question_id: "q1", skill_id: "m-circles" };
const KEY = { id: "k1", question_id: "q1", raw_model_response: { approved_tags: {} } };
let bin: Record<string, unknown> | null;
const fake = fakeSupabase((op) => {
  const row = op.payload as Record<string, unknown>;
  if (op.table === "rejected_questions") {
    if (op.action === "insert") bin = { id: "r1", ...row };
    return { data: bin };
  }
  if (op.table === "quiz_questions" && op.action === "insert" && "is_live" in row)
    return { error: { message: 'cannot insert a non-DEFAULT value into column "is_live"' } };
  if (op.table === "quiz_questions" && op.action === "select")
    return {
      data: {
        ...QUESTION,
        answer_choices: [CHOICE],
        question_skills72: SKILL,
        answer_key_entries: [KEY],
      },
    };
  return { data: null };
});
const put = (table: string) =>
  fake.ops.filter((o) => o.table === table && o.action === "insert").map((o) => o.payload);

beforeEach(() => {
  db.client = fake.client ?? fake;
  fake.ops.length = 0;
  bin = null;
});

it("puts a rejected question back with its choices, its skill and its checked key", async () => {
  await softRejectQuestion("q1");
  await expect(restoreRejectedQuestion("r1")).resolves.toEqual({
    restored: true,
    restoredQuestionId: "q1",
  });
  expect(put("quiz_questions")).toEqual([
    { id: "q1", question_text: "What is x?", correct_answer: "A" },
  ]);
  expect(put("answer_choices")).toMatchObject([[{ ...CHOICE, question_id: "q1" }]]);
  expect(put("question_skills72")).toEqual([[SKILL]]);
  expect(put("answer_key_entries")).toEqual([[KEY]]);
});

it("puts back one rejected before its skill and key were kept", async () => {
  bin = {
    id: "r1",
    original_id: "q1",
    question_snapshot: QUESTION,
    choices_snapshot: [{ letter: "A", choice_text: "4" }],
  };
  await expect(restoreRejectedQuestion("r1")).resolves.toMatchObject({ restored: true });
  expect(put("question_skills72")).toEqual([]);
});
