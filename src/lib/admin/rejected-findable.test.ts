// @vitest-environment node
// What was rejected can be found again, and is called what it is. The database is in memory, with made-up rows.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown, soft: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/supabase/queries/quiz/rejected", () => ({ softRejectQuestion: m.soft }));
import { listOpenFlags } from "./bank";
import { rejectedReviews } from "./portal/bank";
import { readList, statusOf } from "./question-list";
import { archivedRejects, bringBackQuestion, rejectQuestions } from "./reject-questions";
import { selectQuestionPage } from "@/lib/supabase/queries/quiz/question-pages";
import {
  acceptFlaggedQuestion,
  countBankQuestions,
  countNeedingReview,
  selectBankSlugs,
} from "@/lib/supabase/queries/quiz/review";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const question = (n: number, more = {}) => ({
  id: id(n),
  question_text: `Made up ${n}`,
  origin: "original",
  pool: "practice",
  publish_status: "publish_ready",
  import_status: "ok",
  archived_at: null,
  is_live: true,
  node_id: null,
  ...more,
});
let tables: Record<string, Record<string, unknown>[]>;
beforeEach(() => {
  m.soft.mockReset().mockRejectedValue({ code: "23503", message: "still referenced" });
  tables = {
    users: [{ id: "u1", clerk_id: "c_admin" }],
    admin_activity: [],
    answer_choices: [],
    exam_form_items: [],
    flagged_questions: [],
    generated_question_reports: [],
    question_import_flags: [],
    generated_question_reviews: [],
    quiz_questions: [1, 2, 3].map((n) => question(n)),
  };
  m.client = memorySupabase(tables).client;
});

describe("a rejected question that was archived", () => {
  it("is listed with its reason, each of several, until it is brought back", async () => {
    const r = await rejectQuestions([id(1), id(2)], { clerkId: "c_admin", reason: "Wrong. Key" });
    expect(r.archived).toBe(2);
    expect(r.say).toContain("They are in Rejected too.");
    const found = await archivedRejects();
    expect(found.map((q) => [q.text, q.why]).sort()).toEqual([
      ["Made up 1", "Wrong. Key"],
      ["Made up 2", "Wrong. Key"],
    ]);
    await bringBackQuestion(id(1));
    expect((await archivedRejects()).map((q) => q.id)).toEqual([id(2)]);
  });

  it("is found by the line of a single press, the newest first, and nothing else archived is", async () => {
    for (const q of tables.quiz_questions) q.archived_at = "2026-12-01";
    const line = (n: number, at: string, words: string) => ({
      id: `l${n}${at}`,
      action: "question deleted",
      subject: `question:${id(n)}`,
      at,
      words,
    });
    tables.admin_activity.push(
      line(1, "2026-12-01", "Archived 1 question"),
      line(3, "2026-12-03", "Archived 1 imported question"),
      { ...line(2, "2026-12-04", "Archived 2 questions"), subject: "question:many" }
    );
    expect((await archivedRejects()).map((q) => q.id)).toEqual([id(3), id(1)]);
  });

  it("says after one press where it is", async () => {
    const r = await rejectQuestions([id(1)], { clerkId: "c_admin" });
    expect(r.say).toMatch(/You can bring it back from Rejected\.$/);
  });
});

describe("what a question is called", () => {
  it("a generated one goes by the decision in Review, never by Accepted", () => {
    const word = (q: object) => statusOf({ import_status: "ok", ...q }).word;
    expect(word({ origin: "original" })).toBe("Accepted");
    expect(word({ origin: "original", archived_at: "2026-12-01" })).toBe("Archived");
    expect(word({ origin: "generated" })).toBe("Not read yet");
    expect(word({ origin: "generated", verdict: "rejected" })).toBe("Rejected");
    expect(word({ origin: "generated", verdict: "approved" })).toBe("Approved");
  });

  it("the preview reads the decision with the question", async () => {
    tables.quiz_questions = [question(1, { origin: "generated" })];
    tables.generated_question_reviews = [{ question_id: id(1), verdict: "rejected" }];
    m.client = memorySupabase(tables).client;
    const { rows } = await selectQuestionPage(readList({ id: id(1) }));
    expect(statusOf(rows[0]).word).toBe("Rejected");
  });
});

it("the rejected ones of Review come the last first, with the note", async () => {
  const said = (n: number, verdict: string, at: string) => ({
    question_id: id(n),
    skill_id: null,
    verdict,
    note: `Note ${n}`,
    reviewed_at: at,
  });
  tables.generated_question_reviews.push(
    said(1, "rejected", "2026-12-01"),
    said(2, "approved", "2026-12-02"),
    said(3, "rejected", "2026-12-03")
  );
  expect((await rejectedReviews(10))?.map((r) => [r.text, r.note])).toEqual([
    ["Made up 3", "Note 3"],
    ["Made up 1", "Note 1"],
  ]);
});

describe("imported questions", () => {
  beforeEach(() => {
    tables.quiz_questions = [
      question(1),
      question(2, { origin: "generated" }),
      question(3, { pool: "test" }),
      question(4, { import_status: "needs_review", is_live: false }),
      question(5, { import_status: "needs_review", is_live: false, origin: "generated" }),
    ];
    m.client = memorySupabase(tables).client;
  });

  it("leave out the generated ones, and the ones held for an exam", async () => {
    expect(await countBankQuestions()).toBe(1);
    expect((await selectBankSlugs(10)).map((q) => q.id)).toEqual([id(1)]);
    expect(await countNeedingReview()).toBe(1);
  });

  it("an accepted one reaches students only when it is published", async () => {
    expect(await acceptFlaggedQuestion(id(4))).toEqual({ reaches: true });
    tables.quiz_questions[3].publish_status = "needs_human_review";
    expect(await acceptFlaggedQuestion(id(4))).toEqual({ reaches: false });
    expect(await acceptFlaggedQuestion(id(5))).toEqual({ reaches: false });
  });
});

it("a flag on a generated question is told from one on an import", async () => {
  tables.quiz_questions = [question(1), question(2, { origin: "generated" })];
  const flag = (n: number) => ({
    id: `f${n}`,
    question_id: id(n),
    reason: "other",
    status: "open",
    created_at: `2026-12-0${n}`,
  });
  tables.question_import_flags = [flag(1), flag(2)];
  m.client = memorySupabase(tables).client;
  expect((await listOpenFlags()).map((f) => [f.id, f.generated])).toEqual([
    ["f2", true],
    ["f1", false],
  ]);
});
