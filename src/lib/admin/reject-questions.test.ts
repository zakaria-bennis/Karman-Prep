import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "@/test/fake-supabase";

const { soft, db } = vi.hoisted(() => ({
  soft: vi.fn(),
  db: {} as { client?: unknown; exam: string[]; examFails: boolean; told: string[] },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/supabase/queries/quiz/rejected", () => ({ softRejectQuestion: soft }));
import { holdBack, rejectQuestions } from "./reject-questions";

const REPORTS = ["flagged_questions", "generated_question_reports", "question_import_flags"];
const fake = fakeSupabase((op) => {
  if (REPORTS.includes(op.table))
    return { data: op.table === REPORTS[0] ? db.told.map((question_id) => ({ question_id })) : [] };
  return op.table !== "exam_form_items"
    ? {
        data: op.filters
          .flatMap(([f, , ids]) => (f === "in" ? (ids as string[]) : []))
          .map((id) => ({ id })),
      }
    : db.examFails
      ? { error: { message: "down" } }
      : { data: db.exam.map((question_id) => ({ question_id })) };
});
/** The ids each write on the questions asked for. */
const heldAsked = () =>
  fake.ops
    .filter((o) => o.table === "quiz_questions" && o.action === "update")
    .map((o) => o.filters.find(([f]) => f === "in")?.[2]);
const by = { clerkId: "admin" };
/** What the database answers when a student's answer points at the question. */
const answered = { code: "23503", message: "still referenced" };
const archived = () =>
  fake.ops
    .filter((o) => o.table === "quiz_questions" && o.action === "update")
    .map((o) => o.filters.find(([f]) => f === "eq")?.[2]);

beforeEach(() => {
  db.client = fake.client ?? fake;
  db.exam = [];
  db.told = [];
  db.examFails = false;
  fake.ops.length = 0;
  soft.mockReset().mockResolvedValue({ rejected: true });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("archives a question students have answered, which the database will not delete", async () => {
  soft.mockRejectedValue(answered);
  const r = await rejectQuestions(["q1"], by);
  expect(r).toMatchObject({ done: ["q1"], binned: 0, archived: 1 });
  expect(r.say).toMatch(/^Archived\. Students have answered it/);
  expect(archived()).toEqual(["q1"]);
});

it("archives a reported question, whose report and page would go with it", async () => {
  db.told = ["q1"];
  const r = await rejectQuestions(["q1"], by);
  expect(r).toMatchObject({ done: ["q1"], binned: 0, archived: 1 });
  expect(r.say).toBe(
    "Archived. It was reported, so it is kept with its report, but no student gets it again. You can bring it back from Rejected."
  );
  expect(soft).not.toHaveBeenCalled();
  expect(archived()).toEqual(["q1"]);
});

it("archives nothing for any other failure", async () => {
  soft.mockRejectedValue(new Error("down"));
  const r = await rejectQuestions(["q1"], by);
  expect(r).toMatchObject({ done: [], say: "That did not go through. Try again." });
  expect(archived()).toEqual([]);
});

it("leaves a question of a practice exam alone, and takes nothing when that could not be read", async () => {
  db.exam = ["q1"];
  expect((await rejectQuestions(["q1"], by)).say).toMatch(/^It stays\. It is in a practice exam/);
  db.examFails = true;
  await expect(rejectQuestions(["q1"], by)).rejects.toBeTruthy();
  expect(soft).not.toHaveBeenCalled();
  expect(archived()).toEqual([]);
});

it("says what became of each of several", async () => {
  db.exam = ["q4"];
  soft.mockImplementation(async (id: string) => {
    if (id === "q2") throw answered;
    if (id === "q3") throw new Error("down");
    return { rejected: true };
  });
  const r = await rejectQuestions(["q1", "q2", "q3", "q4"], by);
  expect(r.done.sort()).toEqual(["q1", "q2"]);
  expect(r.say).toBe(
    "1 rejected. You can put it back from Rejected. 1 archived, because students have answered it. It is in Rejected too. " +
      "1 stays: it is in a practice exam. 1 did not go through. Try again."
  );
});

describe("holding back", () => {
  const why = { reason: "Two right answers" };

  it("holds a question back, and says students stop getting it", async () => {
    const r = await holdBack(["q1"], why);
    expect(r).toEqual({
      held: ["q1"],
      say: "Held back. No student gets it while it is held back.",
    });
    expect(heldAsked()).toEqual([["q1"]]);
  });

  it("writes a kind of flag the database takes", async () => {
    await holdBack(["q1"], why);
    const sql = readFileSync("supabase/migrations/20260514002443_question_ingestion.sql", "utf8");
    const takes = /import_flag_type IN \(([^)]*)\)/.exec(sql)![1];
    const wrote = fake.ops.find((o) => o.action === "update")!.payload as Record<string, string>;
    expect(takes).toContain(`'${wrote.import_flag_type}'`);
  });

  it("leaves one in a practice exam live, and holds nothing when that could not be read", async () => {
    db.exam = ["q1"];
    const r = await holdBack(["q1"], why);
    expect(r.held).toEqual([]);
    expect(r.say).toMatch(/^It stays\. It is in a practice exam/);
    db.examFails = true;
    await expect(holdBack(["q2"], why)).rejects.toBeTruthy();
    expect(heldAsked()).toEqual([]);
  });

  it("holds the others of several", async () => {
    db.exam = ["q2"];
    const r = await holdBack(["q1", "q2", "q3"], why);
    expect(heldAsked()).toEqual([["q1", "q3"]]);
    expect(r.say).toBe(
      "2 held back. No student gets them while they are held back. 1 stays: it is in a practice exam."
    );
  });
});
