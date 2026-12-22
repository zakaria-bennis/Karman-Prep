/** A generated question that would look wrong on the quiz screen is hidden before a student gets it. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildFresh } from "./serve";
import { fromMathItem } from "./store";
import { HIDE, insertQuestions, withIds } from "./persist";

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
const updates: { row: Row; ids: string[] }[] = [];
/** The few calls insertQuestions makes, on rows kept in memory. */
const db = {
  from: (table: string) => ({
    insert: async (rows: Row[]) => {
      (tables[table] ??= []).push(...rows);
      return { error: null };
    },
    select: () => ({
      in: async (_c: string, ids: string[]) => ({
        error: null,
        data: tables.quiz_questions
          .filter((q) => ids.includes(q.id as string))
          .map((q) => ({
            ...q,
            answer_choices: (tables.answer_choices ?? []).filter((c) => c.question_id === q.id),
          })),
      }),
    }),
    update: (row: Row) => ({
      in: async (_c: string, ids: string[]) => {
        updates.push({ row, ids });
        return { error: null };
      },
    }),
    delete: () => ({ in: async () => ({ error: null }) }),
  }),
} as never;

beforeEach(() => {
  for (const t of Object.keys(tables)) delete tables[t];
  updates.length = 0;
});

describe("insertQuestions", () => {
  const good = () => {
    let n = 7;
    return fromMathItem(buildFresh("m-circles", 4, () => (n = (n * 48271) % 2147483647))!);
  };

  it("lets a right question through", async () => {
    const made = await insertQuestions(db, [withIds(good())], "batch", "a".repeat(64));
    expect(made).toMatchObject({ admitted: 1, hidden: [] });
    expect(updates).toEqual([]);
  });

  it("hides one that names a table it does not show", async () => {
    const q = {
      ...good(),
      questionText: "The table shows two values. What is the value of $x$?",
      figure: null,
    };
    const pending = withIds(q);
    const made = await insertQuestions(db, [pending], "batch", "a".repeat(64));
    expect(made).toMatchObject({ admitted: 0, hidden: [pending.ids.question] });
    expect(updates).toEqual([{ row: HIDE, ids: [pending.ids.question] }]);
  });
});
