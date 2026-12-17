// The real read behind "Private hours outlast the SAT" (supabasePlanDataSource().privateHoursLeft):
// the same count the Schedule and the booking endpoints make (bookings/state.ts), from rows.
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { supabasePlanDataSource } from "./resolve";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("tests pass a fake client");
  },
}));

type Row = Record<string, unknown>;
const ME = "user_me";
const NOW = Date.now();
const iso = (hoursFromNow: number) => new Date(NOW + hoursFromNow * 3_600_000).toISOString();

let tables: Record<string, Row[]>;
let failing: string | null;

/** Answers each table with its rows, filtered by `eq`; every other filter is taken as matched. */
function fakeClient(): SupabaseClient {
  const from = (table: string) => {
    let rows = [...(tables[table] ?? [])];
    const answer = () =>
      failing === table
        ? { data: null, error: { message: "Synthetic read failure", code: "XX000" } }
        : { data: rows, error: null };
    const query = {
      select: () => query,
      eq(column: string, value: unknown) {
        rows = rows.filter((row) => !(column in row) || row[column] === value);
        return query;
      },
      in: () => query,
      is: () => query,
      lte: () => query,
      gte: () => query,
      order: () => query,
      limit: () => query,
      maybeSingle: async () => {
        const a = answer();
        return { data: a.data?.[0] ?? null, error: a.error };
      },
      then<T>(resolve: (value: ReturnType<typeof answer>) => T) {
        return Promise.resolve(resolve(answer()));
      },
    };
    return query;
  };
  return { from } as unknown as SupabaseClient;
}

const session = (start: number, status: string, minutes = 60) => ({
  id: `b${start}${status}`,
  status,
  scheduled_start: iso(start),
  scheduled_end: iso(start + minutes / 60),
  zoom_join_url: null,
  reschedule_count: 0,
  credit_forfeited: false,
  created_at: iso(-500),
});
/** Ten hours held (Private 10), the SAT long gone. */
const heldTen = () => Array.from({ length: 10 }, (_, i) => session(-300 + i * 24, "completed"));

const hoursLeft = () => supabasePlanDataSource(fakeClient()).privateHoursLeft!(ME);

beforeEach(() => {
  failing = null;
  tables = {
    users: [{ id: "uuid-me", clerk_id: ME }],
    plan_grants: [{ plan_id: "private-10", starts_at: iso(-400), expires_at: null }],
    bookings: [],
    private_hour_purchases: [],
    booking_changes: [],
  };
});

describe("the real read of Private hours not yet held", () => {
  it("hours never booked are not held", async () => {
    tables.bookings = heldTen().slice(0, 8);
    expect(await hoursLeft()).toBe(true);
  });

  it("every hour held: none left", async () => {
    tables.bookings = heldTen();
    expect(await hoursLeft()).toBe(false);
  });

  it("an hour booked for a session still to come is not held", async () => {
    tables.bookings = [...heldTen().slice(0, 9), session(48, "scheduled")];
    expect(await hoursLeft()).toBe(true);
  });

  it("extra hours count, but not once refunded in full; in part, by what is left", async () => {
    tables.bookings = heldTen();
    const extra = { user_id: "uuid-me", hours: 2, amount_cents: 29900 };
    tables.private_hour_purchases = [{ ...extra, refunded_cents: 0 }];
    expect(await hoursLeft()).toBe(true);
    tables.private_hour_purchases = [{ ...extra, refunded_cents: 29900 }];
    expect(await hoursLeft()).toBe(false);
    tables.private_hour_purchases = [{ ...extra, refunded_cents: 14950 }];
    expect(await hoursLeft()).toBe(true);
  });

  it("a read that fails throws, so getPlan keeps the package open", async () => {
    failing = "bookings";
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(hoursLeft()).rejects.toThrow(/could not be read/);
  });
});
