// @vitest-environment node
// The bank's search finds the questions that hold every typed word, in any place, and can read past the first 50.
import { beforeEach, expect, it, vi } from "vitest";

const WORDS = [
  "A linear function is shown on the graph",
  "The graph of a linear function",
  "A linear equation",
];
const db = vi.hoisted(() => ({
  rows: [] as { id: string; question_text: string; concept_slug?: string }[],
  tags: [] as { question_id: string; skill_id: string }[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let rows = (table === "quiz_questions" ? [...db.rows] : []) as typeof db.rows;
      // the older tags of the answer key, which practice does not go by
      const other: Record<string, object[]> = {
        question_skills72: db.tags,
        answer_key_entries: db.rows.map((r) => ({
          question_id: r.id,
          tag: "ma-skill-equivalent-expressions",
        })),
      };
      const q = {
        select: () => q,
        in: () => q,
        order: () => q,
        ilike: (_: string, p: string) => (
          (rows = rows.filter((r) => r.question_text.toLowerCase().includes(p.slice(1, -1)))),
          q
        ),
        limit: (n: number) => ((rows = rows.slice(0, n)), q),
        then: (done: (r: unknown) => unknown) =>
          Promise.resolve(done({ data: other[table] ?? rows, error: null })),
      };
      return q;
    },
  }),
}));
import { SKILLS72 } from "@/lib/skills/ids72";
import { skillNames } from "@/lib/supabase/queries/quiz/question-pages";
import { searchBank } from "./bank";

beforeEach(() => {
  db.rows = WORDS.map((question_text, i) => ({ id: `q${i}`, question_text }));
});

it("finds every question that holds all the words, in any order", async () => {
  const found = await searchBank("graph LINEAR function");
  expect(found.hits.map((h) => h.id)).toEqual(["q0", "q1"]);
});

it("reads past the first 50 when it is asked for more", async () => {
  db.rows = Array.from({ length: 120 }, (_, i) => ({ id: `q${i}`, question_text: "a graph" }));
  expect(await searchBank("graph")).toMatchObject({ more: true, hits: { length: 50 } });
  expect(await searchBank("graph", 100)).toMatchObject({ more: true, hits: { length: 100 } });
  expect(await searchBank("graph", 150)).toMatchObject({ more: false, hits: { length: 120 } });
});

it("names the skill practice goes by, or the one a question was imported with, and none when it has neither", async () => {
  db.tags = [{ question_id: "q0", skill_id: SKILLS72[0].id }];
  db.rows[1].concept_slug = "linear-functions";
  const { hits } = await searchBank("linear");
  expect(hits.map((h) => h.skill)).toEqual([SKILLS72[0].name, "Linear Functions", null]);
  // the question's own page and the other lists ask the same
  expect([...(await skillNames(["q0", "q1", "q2"])).values()]).toEqual(
    hits.flatMap((h) => h.skill ?? [])
  );
});
