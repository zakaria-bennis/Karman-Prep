// The scores a guarantee start may be set from, read for every waiting student in one go: each student
// gets their own exams and reports, those filed under their seats included, and never another's.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { tables, reads } = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  reads: [] as { table: string; named: number }[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let list = tables[table] ?? [];
      const q = {
        select: () => q,
        in: (column: string, ids: string[]) => {
          reads.push({ table, named: ids.length });
          list = list.filter((r) => ids.includes(r[column] as string));
          return q;
        },
        eq: (column: string, value: unknown) => {
          list = list.filter((r) => r[column] === value);
          return q;
        },
        not: (column: string) => {
          list = list.filter((r) => r[column] !== null);
          return q;
        },
        then: (done: (v: object) => unknown) => done({ data: list, error: null }),
      };
      return q;
    },
  }),
}));

import { startChoicesFor, startChoicesForAll } from "./start-choices";

const report = (id: string, over: object) => ({
  id,
  kind: "before",
  student_clerk_id: null,
  reservation_id: null,
  created_at: `2026-11-0${id.length}T00:00:00Z`,
  read_total: 1100,
  student_total: null,
  corrected_at: null,
  review_verdict: null,
  ...over,
});

beforeEach(() => {
  reads.length = 0;
  tables.seat_reservations = [{ id: "seat-ana", clerk_user_id: "ana" }];
  tables.exam_sittings = [
    { id: "s1", student_id: "ana", form: 99, completed_at: "2026-10-01", result: { total: 1010 } },
    { id: "s2", student_id: "ben", form: 99, completed_at: "2026-10-02", result: { total: 1200 } },
    { id: "s3", student_id: "ben", form: 99, completed_at: null, result: null },
    { id: "s4", student_id: "ben", form: 1, completed_at: "2026-10-03", result: { total: 1500 } },
  ];
  tables.score_reports = [
    report("r", { student_clerk_id: "ana", reservation_id: "seat-ana" }),
    report("rr", { reservation_id: "seat-ana", corrected_at: "x", student_total: 1130 }),
    report("rrr", { student_clerk_id: "ben", review_verdict: "fake" }),
    report("rrrr", { reservation_id: "seat-alone", read_total: 990 }),
    report("rrrrr", { student_clerk_id: "ben", kind: "after" }),
  ];
});

const told = (list: { id: string; score: number }[]) => list.map((c) => `${c.id}:${c.score}`);

describe("the scores a start may be set from", () => {
  it("gives each student their own, seats included, once each and the oldest first", async () => {
    const [ana, ben, alone, nobody] = await startChoicesForAll([
      { clerk: "ana" },
      { clerk: "ben" },
      { seat: "seat-alone" },
      { seat: "" },
    ]);
    expect(told(ana)).toEqual(["s1:1010", "r:1100", "rr:1130"]);
    expect(told(ben)).toEqual(["s2:1200"]);
    expect(told(alone)).toEqual(["rrrr:990"]);
    expect(nobody).toEqual([]);
  });
  it("is the same for one student asked alone", async () => {
    expect(told(await startChoicesFor({ clerk: "ana" }))).toEqual(["s1:1010", "r:1100", "rr:1130"]);
    expect(await startChoicesFor({})).toEqual([]);
  });
  it("asks once for forty students, not once for each", async () => {
    await startChoicesForAll(Array.from({ length: 90 }, (_, i) => ({ clerk: `c${i}` })));
    expect(reads.filter((r) => r.table === "exam_sittings").map((r) => r.named)).toEqual([
      40, 40, 10,
    ]);
    expect(Math.max(...reads.map((r) => r.named))).toBe(40);
  });
});
