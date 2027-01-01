// @vitest-environment node
// The bank's search finds the questions that hold every typed word, in any place, and can read past the first 50.
import { beforeEach, expect, it, vi } from "vitest";

const WORDS = [
  "A linear function is shown on the graph",
  "The graph of a linear function",
  "A linear equation",
];
const db = vi.hoisted(() => ({ rows: [] as { id: string; question_text: string }[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let rows = table === "quiz_questions" ? [...db.rows] : [];
      const q = {
        select: () => q,
        in: () => q,
        order: () => q,
        ilike: (_: string, p: string) => (
          (rows = rows.filter((r) => r.question_text.toLowerCase().includes(p.slice(1, -1)))),
          q
        ),
        limit: (n: number) => ((rows = rows.slice(0, n)), q),
        then: (done: (r: unknown) => unknown) => Promise.resolve(done({ data: rows, error: null })),
      };
      return q;
    },
  }),
}));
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
