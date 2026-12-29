// What counts as a Private hour still to use, from the rows (founder, 2026-12-29: "private students must use
// all their credits before they join a cohort"). The count itself is the Schedule's (bookings/state.ts).
import { beforeEach, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const h = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, failing: "" }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from(table: string) {
      let rows = [...(h.tables[table] ?? [])];
      const answer = () =>
        h.failing === table
          ? { data: null, error: { message: "Synthetic", code: "08006" } }
          : { data: rows, error: null };
      const keep = (test: (r: Row) => boolean) => ((rows = rows.filter(test)), q);
      const q = {
        select: () => q,
        order: () => q,
        limit: () => q,
        eq: (c: string, v: unknown) => keep((r) => r[c] === v),
        in: (c: string, v: unknown[]) => keep((r) => v.includes(r[c])),
        is: (c: string, v: unknown) => keep((r) => (r[c] ?? null) === v),
        lte: (c: string, v: string) => keep((r) => String(r[c]) <= v),
        gte: (c: string, v: string) => keep((r) => String(r[c]) >= v),
        maybeSingle: async () => ({ ...answer(), data: answer().data?.[0] ?? null }),
        then: (ok: (v: unknown) => unknown) => Promise.resolve(answer()).then(ok),
      };
      return q;
    },
  }),
}));

import { hoursToUse } from "./private-hours";

const iso = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const pack = (over: Row = {}) => ({
  user_id: "c-kid",
  plan_id: "private-10",
  starts_at: iso(-1000),
  expires_at: null,
  revoked_at: null,
  ...over,
});
const bought = (hours: number, refunded_cents = 0) => ({
  user_id: "kid",
  hours,
  amount_cents: hours * 10_000,
  refunded_cents,
});
const session = (start: number, status = "scheduled", minutes = 60, credit_forfeited = false) => ({
  id: `b${start}`,
  student_id: "kid",
  plan_tier: "private",
  status,
  scheduled_start: iso(start),
  scheduled_end: iso(start + minutes / 60),
  credit_forfeited,
  created_at: iso(-900),
});
const held = (n: number) =>
  Array.from({ length: n }, (_, i) => session(-900 + i * 24, "completed"));

beforeEach(() => {
  h.failing = "";
  h.tables = {
    users: [{ id: "kid", clerk_id: "c-kid" }],
    plan_grants: [pack()],
    bookings: held(10),
    private_hour_purchases: [],
    booking_changes: [],
  };
});

it("a package whose sessions were all held leaves nothing", async () => {
  expect(await hoursToUse("c-kid")).toBeNull();
});

it("a student who never had Private, or has no account row yet, has none", async () => {
  h.tables.plan_grants = [];
  h.tables.bookings = [];
  expect(await hoursToUse("c-kid")).toBeNull();
  expect(await hoursToUse("c-nobody")).toBeNull();
});

it("half an hour left still counts", async () => {
  h.tables.bookings = [...held(8), session(-100, "completed", 90)];
  expect(await hoursToUse("c-kid")).toEqual({ total: 0.5, booked: 0 });
});

it("a session booked for later is not used yet", async () => {
  h.tables.bookings = [...held(9), session(48)];
  expect(await hoursToUse("c-kid")).toEqual({ total: 1, booked: 1 });
});

it("a canceled session gives its hour back, unless it was canceled too late", async () => {
  h.tables.bookings = [...held(9), session(48, "cancelled")];
  expect(await hoursToUse("c-kid")).toEqual({ total: 1, booked: 0 });
  h.tables.bookings = [...held(9), session(48, "cancelled", 60, true)];
  expect(await hoursToUse("c-kid")).toBeNull();
});

it("hours bought on the Schedule count, with or without a package", async () => {
  h.tables.private_hour_purchases = [bought(3)];
  expect(await hoursToUse("c-kid")).toEqual({ total: 3, booked: 0 });
  h.tables.plan_grants = [];
  h.tables.bookings = [];
  expect(await hoursToUse("c-kid")).toEqual({ total: 3, booked: 0 });
});

it("a revoked package and refunded hours do not", async () => {
  h.tables.plan_grants = [pack({ revoked_at: iso(-10) })];
  h.tables.bookings = [];
  h.tables.private_hour_purchases = [bought(3, 30_000)];
  expect(await hoursToUse("c-kid")).toBeNull();
});

it.each(["users", "plan_grants", "bookings", "private_hour_purchases"])(
  "throws when %s cannot be read, so nothing is sold on a guess",
  async (table) => {
    h.failing = table;
    await expect(hoursToUse("c-kid")).rejects.toThrow("could not be read");
  }
);
