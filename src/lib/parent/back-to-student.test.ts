import { beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  tables: {} as Record<string, unknown[]>,
  plan: "free",
  written: null as unknown,
  all: [] as [string, unknown][],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: h.plan }) }));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from(table: string) {
      const rows = () => h.tables[table] ?? [];
      const q = {
        select: () => q,
        eq: () => q,
        or: () => q,
        not: () => q,
        is: () => q,
        single: async () => ({ data: rows()[0], error: null }),
        neq: () => q,
        update: (row: unknown) => ((h.written = row), h.all.push([table, row]), q),
        limit: async () => ({ data: rows(), error: null }),
        maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
        then: (done: (r: unknown) => void) => done({ error: null }),
      };
      return q;
    },
  }),
}));
import { becomeStudent } from "./back-to-student";

beforeEach(() => {
  h.tables = { users: [{ id: "u1", role: "parent" }] };
  h.plan = "free";
  h.written = null;
  h.all = [];
});

it("a parent's account that has done nothing yet is a student's again", async () => {
  expect(await becomeStudent("c1")).toBe(true);
  expect(h.written).toEqual({ role: "student", onboarding_completed_at: null });
  // the links it sent connect nobody any more
  expect(h.all[0]).toEqual([
    "student_invites",
    { revoked_at: expect.any(String), student_label: null },
  ]);
});
it("one with a child, an invite a child said yes to, a payment or a plan stays a parent's", async () => {
  for (const table of ["parent_student_links", "student_invites", "seat_reservations"]) {
    h.tables[table] = [{ id: "x" }];
    expect(await becomeStudent("c1"), table).toBe(false);
    delete h.tables[table];
  }
  h.plan = "private-20";
  expect(await becomeStudent("c1")).toBe(false);
  expect(h.written).toBeNull();
});
it("a tutor or an admin is never changed, and a student needs no change", async () => {
  h.tables.users = [{ id: "u1", role: "tutor" }];
  expect(await becomeStudent("c1")).toBe(false);
  h.tables.users = [{ id: "u1", role: "student" }];
  expect(await becomeStudent("c1")).toBe(true);
  expect(h.written).toBeNull();
});
