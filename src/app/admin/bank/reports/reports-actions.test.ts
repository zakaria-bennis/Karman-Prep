// @vitest-environment node
// A generated report can be dealt with, every kind can be brought back later, and the menu, the bank and the list count
// the same ones. A small stand-in for the database that filters, as the real one does.
import { beforeEach, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ clerkId: "c_admin", userId: "u_admin" }),
}));
vi.mock("@/lib/admin/portal/as-student", () => ({ loadAsStudent: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const all = (db.tables[table] ??= []);
      let keep = (_: Row) => true;
      let change: Row | null = null;
      let drop = false;
      const and = (f: (r: Row) => boolean) => {
        const before = keep;
        keep = (r) => before(r) && f(r);
        return q;
      };
      const q = {
        select: () => q,
        order: () => q,
        limit: () => q,
        range: () => q,
        eq: (c: string, v: unknown) => and((r) => r[c] === v),
        in: (c: string, v: unknown[]) => and((r) => v.includes(r[c])),
        like: (c: string, v: string) => and((r) => String(r[c]).startsWith(v.slice(0, -1))),
        not: (c: string) => and((r) => r[c] != null),
        insert: (r: Row) => (all.push({ at: "2027-01-01T10:00:00Z", ...r }), q),
        update: (r: Row) => ((change = r), q),
        delete: () => ((drop = true), q),
        then: (done: (r: unknown) => unknown) => {
          const data = all.filter(keep);
          if (change) for (const r of data) Object.assign(r, change);
          if (drop) db.tables[table] = all.filter((r) => !data.includes(r));
          return Promise.resolve(done({ data, count: data.length, error: null }));
        },
      };
      return q;
    },
  }),
}));
import { loadReports } from "@/lib/admin/portal/bank";
import { loadDealtWith, reportsWaiting } from "@/lib/admin/portal/reports";
import { bringReportBack, dealWithGenerated, dealWithReport } from "./actions";

const S = "11111111-1111-4111-8111-111111111111";
const G = "22222222-2222-4222-8222-222222222222";
const I = "33333333-3333-4333-8333-333333333333";
const at = "2026-12-31T10:00:00Z";
beforeEach(() => {
  db.tables = {
    flagged_questions: [
      { id: S, question_id: "q1", flag_note: "Odd", created_at: at, resolved: false },
    ],
    generated_question_reports: [
      { id: G, question_id: "q2", reason: "Two answers", created_at: at },
    ],
    question_import_flags: [
      { id: I, question_id: "q3", reason: "other", note: "No figure", status: "open" },
    ],
  };
});

it("counts all three kinds, as the list shows them", async () => {
  expect(await reportsWaiting()).toBe(3);
  expect(await loadReports()).toHaveLength(2); // the imports' own list is read apart
});

it("takes a generated report off the list and the count, and brings it back", async () => {
  expect(await dealWithGenerated({ reportId: G })).toMatchObject({ ok: true });
  expect((await loadReports())!.map((r) => r.id)).toEqual([S]);
  expect(await reportsWaiting()).toBe(2);
  expect(await loadDealtWith()).toMatchObject([{ id: G, kind: "generated", note: "Two answers" }]);
  expect(await bringReportBack({ kind: "generated", reportId: G })).toMatchObject({ ok: true });
  expect(await reportsWaiting()).toBe(3);
  expect(await loadDealtWith()).toEqual([]);
});

it.each([
  ["student", S, () => dealWithReport({ reportId: S })],
  [
    "import",
    I,
    async () =>
      Object.assign(db.tables.question_import_flags[0], { status: "resolved", resolved_at: at }),
  ],
] as const)("brings back a %s report dealt with long ago", async (kind, reportId, deal) => {
  await deal();
  expect(await reportsWaiting()).toBe(2);
  expect(await loadDealtWith()).toMatchObject([{ id: reportId, kind }]);
  await bringReportBack({ kind, reportId });
  expect(await reportsWaiting()).toBe(3);
  expect(db.tables.admin_activity.at(-1)).toMatchObject({ action: "report brought back" });
});
