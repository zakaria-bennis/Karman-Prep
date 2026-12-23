// Money totals read every row (past Supabase's 1,000-row cap), and a failed read is never shown as $0
// (review finding B4, 2026-11-30).
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  tables: {} as Record<string, unknown[]>,
  failing: null as string | null,
}));

vi.mock("server-only", () => ({}));

function client() {
  return {
    from(table: string) {
      const chain: Record<string, unknown> = {};
      for (const k of ["select", "is", "gte", "in", "eq", "not", "order", "limit"])
        chain[k] = () => chain;
      const answer = (rows: unknown[]) =>
        db.failing === table
          ? { data: null, error: { message: `${table} failed` } }
          : { data: rows, error: null };
      chain.range = (from: number, to: number) =>
        Promise.resolve(
          answer((db.tables[table] ?? []).slice(from, Math.min(to + 1, from + 1000)))
        );
      chain.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve(answer((db.tables[table] ?? []).slice(0, 1000))).then(ok);
      return chain;
    },
  };
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: client }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: client }));

import { loadRevenueInput, loadRevenueOrNull } from "./load";

beforeEach(() => {
  db.failing = null;
  db.tables = {
    subscriptions: Array.from({ length: 1500 }, (_, i) => ({
      id: `s${String(i).padStart(5, "0")}`,
      user_id: `user_${i}`,
      plan_id: "pro",
      billing_term: "monthly",
      status: "active",
      created_at: "2026-11-01T00:00:00Z",
      canceled_at: null,
      trial_end: null,
    })),
    users: Array.from({ length: 2500 }, (_, i) => ({ id: `u${i}`, clerk_id: `user_${i}` })),
  };
});

describe("loadRevenueInput", () => {
  it("reads every subscription and every student, past 1,000 rows", async () => {
    const input = await loadRevenueInput(Date.parse("2026-11-30T12:00:00Z"));
    expect(input.subs).toHaveLength(1500);
    // 2,500 students, 1,500 of them on a plan
    expect(input.freeStudents).toBe(1000);
  });
});

describe("loadRevenueOrNull", () => {
  it("gives null, not empty money, when a read fails", async () => {
    db.failing = "refunds";
    expect(await loadRevenueOrNull(Date.now())).toBeNull();
  });
  it("gives the money when every read works", async () => {
    expect((await loadRevenueOrNull(Date.now()))?.subs).toHaveLength(1500);
  });
});
