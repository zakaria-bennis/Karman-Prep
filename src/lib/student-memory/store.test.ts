// Notes as they are kept: the same mistake twice is one note seen twice, and one place never counts twice.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
import { keepNotes, readNotes, taughtIn, WORK_ON } from "./store";

type Row = Record<string, unknown> & { id: string; last_on: string; seen_in: string[] };
let rows: Row[] = [];
let down = false;
const db = {
  from: () => {
    const tests: ((r: Row) => boolean)[] = [];
    let change: Partial<Row> | null = null;
    let added: Row | null = null;
    const run = () => {
      if (down) return { data: null, error: new Error("down") };
      if (added) return { data: added, error: null };
      const found = rows.filter((r) => tests.every((t) => t(r)));
      if (change) for (const r of found) Object.assign(r, change);
      return { data: structuredClone(found), error: null };
    };
    const q: Record<string, unknown> = {};
    for (const k of ["select", "order", "limit"]) q[k] = () => q;
    q.eq = (k: string, v: unknown) => (tests.push((r) => r[k] === v), q);
    q.gte = (k: string, v: string) => (tests.push((r) => String(r[k]) >= v), q);
    q.contains = (_: string, v: string[]) => (
      tests.push((r) => v.every((x) => r.seen_in.includes(x))),
      q
    );
    q.update = (to: Partial<Row>) => ((change = to), q);
    q.insert = (r: Omit<Row, "id">) => {
      if (!down) rows.push((added = { ...r, id: `n${rows.length + 1}` } as Row));
      return q;
    };
    q.single = async () => run();
    q.then = (done: (r: unknown) => unknown) => Promise.resolve(run()).then(done);
    return q;
  },
} as unknown as SupabaseClient;

const JAN10 = Date.parse("2027-01-10T18:00:00Z");
const JAN14 = Date.parse("2027-01-14T18:00:00Z");
const miss = {
  skillId: "m-circle-equations",
  kind: "mix-up" as const,
  note: "uses the diameter where the radius is needed",
};
beforeEach(() => {
  rows = [];
  down = false;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("keeping notes", () => {
  it("counts a mistake that came back, however it is worded, on one note", async () => {
    await keepNotes("u1", "ask", "q1", [miss], db, JAN10);
    const again = { ...miss, note: "uses diameter in place of radius" };
    await keepNotes("u1", "session", "t1", [again], db, JAN14);
    expect(rows).toHaveLength(1);
    expect(await readNotes("u1", db, JAN14)).toMatchObject([
      { note: miss.note, times: 2, lastOn: "2027-01-14", source: "ask" },
    ]);
  });
  it("counts one place once, so a transcript read again adds nothing", async () => {
    await keepNotes("u1", "session", "t1", [miss], db, JAN10);
    await keepNotes("u1", "session", "t1", [miss, miss], db, JAN14);
    expect(rows.map((r) => [r.seen_in, r.last_on])).toEqual([[["t1"], "2027-01-10"]]);
  });
  it("counts a question once, asked about and checked", async () => {
    await keepNotes("u1", "ask", "q1", [miss], db, JAN10);
    await keepNotes("u1", "work", `${WORK_ON}q1`, [miss], db, JAN14);
    expect(rows).toHaveLength(1);
    expect(await readNotes("u1", db, JAN14)).toMatchObject([{ times: 1 }]);
  });
  it("keeps each student's apart, and nothing on a skill that is not ours", async () => {
    await keepNotes("u1", "ask", "q1", [miss, { ...miss, skillId: "m-made-up" }], db, JAN10);
    await keepNotes("u2", "ask", "q1", [miss], db, JAN10);
    expect(rows.map((r) => r.student_user_id)).toEqual(["u1", "u2"]);
    expect(await readNotes("u1", db, JAN10)).toHaveLength(1);
  });
  it("forgets after the weeks the plan reads", async () => {
    await keepNotes("u1", "ask", "q1", [miss], db, JAN10);
    expect(await readNotes("u1", db, JAN10 + 60 * 86_400_000)).toEqual([]);
  });
  it("breaks no page when it cannot be read, and says so when it cannot be written", async () => {
    down = true;
    expect(await readNotes("u1", db, JAN10)).toEqual([]);
    await expect(keepNotes("u1", "session", "t1", [miss], db, JAN10)).rejects.toThrow("down");
  });
});

it("names the skills one session taught, and not another's", async () => {
  const taught = { ...miss, kind: "taught" as const, note: "completing the square" };
  await keepNotes("u1", "session", "t1", [taught], db, JAN10);
  await keepNotes("u1", "session", "t2", [miss], db, JAN10);
  expect(await taughtIn("u1", "t1", db)).toEqual(["Circle equations"]);
  expect(await taughtIn("u1", "t2", db)).toEqual([]);
});
