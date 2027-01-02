// Going back to the older code: a quiz that keeps cards gets whole copies again. Invented questions.
import { beforeEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { makeSetsWhole } from "./whole-sets";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
type Saved = { id: string; started_at: string; completed_at: null; snapshots: unknown[] };
let saved: Saved[];
/** A student goes on between the read and the write. */
let meanwhile: (() => void) | null;

/** As much of the database as this asks for. */
const db = {
  rpc: async (_: string, { p_ids }: { p_ids: string[] }) => ({
    error: null,
    data: p_ids.flatMap((id, i) =>
      id === uuid(9)
        ? []
        : [
            {
              n: i + 1,
              question: {
                id,
                question_text: `Question ${id.slice(-1)}`,
                correct_answer: "B",
                answer_choices: [],
              },
            },
          ]
    ),
  }),
  from: () => {
    const tests: ((r: Saved) => boolean)[] = [];
    let patch: Partial<Saved> | null = null;
    const at = (r: Saved, path: string) => {
      const [, n, key] = path.match(/^snapshots->(-?\d+)(?:->>(\w+))?$/)!;
      const q = r.snapshots.at(Number(n)) as Record<string, unknown> | undefined;
      return (key ? q?.[key] : q) ?? null;
    };
    const q = {
      select: () => q,
      update: (p: Partial<Saved>) => ((patch = p), q),
      order: () => q,
      limit: () => q,
      gt: (_: string, id: string) => (tests.push((r) => r.id > id), q),
      not: (path: string) => (tests.push((r) => at(r, path) !== null), q),
      is: (path: string) => (tests.push((r) => at(r, path) === null), q),
      eq: (path: string, v: string) => (
        tests.push((r) => (path === "id" ? r.id === v : at(r, path) === v)),
        q
      ),
      then: (done: (v: unknown) => void) => {
        if (patch) meanwhile?.();
        const rows = saved.filter((r) => tests.every((ok) => ok(r)));
        const data = structuredClone(rows);
        if (patch) rows.forEach((r) => Object.assign(r, structuredClone(patch)));
        done({ data, error: null });
      },
    };
    return q;
  },
} as unknown as SupabaseClient;

const card = (n: number) => ({ q: uuid(n), k: "circles", d: 4 });
const set = (id: number, snapshots: unknown[]): Saved => ({
  id: uuid(id),
  started_at: "2027-01-01T00:00:00Z",
  completed_at: null,
  snapshots,
});
const old = {
  student: { id: uuid(7), question_text: "An old copy" },
  answer: { correctAnswer: "A" },
};

beforeEach(() => {
  meanwhile = null;
  saved = [set(101, [card(1), card(2)]), set(102, [old]), set(103, [old, card(3)])];
});

it("gives a set the whole copies the older code reads, and leaves the older sets alone", async () => {
  expect(await makeSetsWhole(db, { write: true })).toMatchObject({
    found: 2,
    written: 2,
    moved: 0,
  });
  expect(saved[0].snapshots).toMatchObject([
    {
      binding: { questionId: uuid(1), catalogSkillId: "circles" },
      student: { id: uuid(1), question_text: "Question 1", difficulty_level: 4 },
      answer: { correctAnswer: "B" },
    },
    { student: { id: uuid(2) } },
  ]);
  expect(JSON.stringify(saved)).not.toContain('"card"');
  expect(saved[1].snapshots).toEqual([old]);
  expect(saved[2].snapshots).toMatchObject([old, { student: { id: uuid(3) } }]);
  // once more: nothing is left to do
  expect(await makeSetsWhole(db, { write: true })).toMatchObject({ found: 0, written: 0 });
});

it("writes nothing when it is only asked to count", async () => {
  const before = structuredClone(saved);
  const told = await makeSetsWhole(db, { write: false });
  expect(told).toMatchObject({ found: 2, written: 0 });
  expect(told.bytes).toBeGreaterThan(100);
  expect(saved).toEqual(before);
});

it("does not write over a set that changed in the same moment", async () => {
  saved = [set(101, [card(1)])];
  meanwhile = () => void (saved[0].snapshots = [card(1), card(2)]);
  expect(await makeSetsWhole(db, { write: true })).toMatchObject({ written: 0, moved: 1 });
  expect(saved[0].snapshots).toEqual([card(1), card(2)]);
});

it("leaves a set whose questions are all gone as it is", async () => {
  saved = [set(101, [card(9)])];
  expect(await makeSetsWhole(db, { write: true })).toMatchObject({ gone: 1, written: 0 });
  expect(saved[0].snapshots).toEqual([card(9)]);
});

it("names a set whose cards cannot be read, and goes on with the others", async () => {
  const broken = { q: uuid(1), k: null, d: 4 };
  saved.unshift(set(100, [broken]));
  expect(await makeSetsWhole(db, { write: true })).toMatchObject({
    ...{ found: 3, written: 2 },
    unread: [uuid(100)],
  });
  expect(saved[0].snapshots).toEqual([broken]);
});
