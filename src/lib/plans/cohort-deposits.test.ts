// The deposits sold on the terms of 2026-12-28: which paid checkouts get a row, and what is read back.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const t = vi.hoisted(() => ({
  ops: [] as FakeOp[],
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  const f = fakeSupabase((op) => t.answer(op));
  t.ops = f.ops;
  return { createAdminClient: () => f.client };
});

import { NEXT_PROGRAMS } from "@/lib/marketing/offer";
import {
  classStartDay,
  depositRows,
  keepDeposit,
  keepOpenings,
  markPaidInFull,
  seatOpening,
  type DepositRow,
} from "./cohort-deposits";
import { DEPOSIT_TERMS, SEAT_TERMS } from "./cohort-opening";

const [MAY] = NEXT_PROGRAMS;
const session = (metadata: Record<string, string>) => ({ id: "cs_1", metadata }) as never;
const sold = { ...SEAT_TERMS, term: "installments", programId: MAY.id };

beforeEach(() => {
  t.ops.length = 0;
  t.answer = () => ({});
});

describe("keeping a deposit's terms", () => {
  it("keeps one row for a deposit sold on these terms", async () => {
    await keepDeposit(session(sold));
    expect(t.ops).toHaveLength(1);
    expect(t.ops[0].table).toBe("cohort_deposits");
    expect(t.ops[0].payload).toMatchObject({
      opens_at: "2027-02-15T06:00:00.000Z",
      full_month_before: true,
    });
    expect(t.ops[0].payload).not.toHaveProperty("paid_in_full_at");
  });

  it("keeps one for a seat paid in full, open a month before class", async () => {
    await keepDeposit(session({ ...sold, term: "full" }), new Date("2026-12-31T00:00:00.000Z"));
    expect(t.ops[0].payload).toMatchObject({
      opens_at: "2027-02-01T06:00:00.000Z",
      paid_in_full_at: "2026-12-31T00:00:00.000Z",
      full_month_before: true,
    });
  });

  it("keeps a deposit of the earlier terms as it was sold: at once when paid up", async () => {
    await keepDeposit(session({ ...sold, ...DEPOSIT_TERMS }));
    expect(t.ops[0].payload).toMatchObject({ full_month_before: false });
  });

  it("keeps none for a seat sold before them, or anything else", async () => {
    await keepDeposit(session({ term: "installments", programId: MAY.id }));
    await keepDeposit(session({ term: "full", programId: MAY.id }));
    await keepDeposit(session({ ...sold, ...DEPOSIT_TERMS, term: "full" }));
    await keepDeposit(session({}));
    expect(t.ops).toHaveLength(0);
  });

  it("stops the payment's handling when it cannot be kept, so Stripe sends it again", async () => {
    t.answer = () => ({ error: { message: "down" } });
    await expect(keepDeposit(session(sold))).rejects.toThrow("down");
    await expect(markPaidInFull("cs_1")).rejects.toThrow("down");
  });

  it("carries on when the table is not there yet", async () => {
    t.answer = () => ({ error: { message: "no table", code: "42P01" } });
    await expect(keepDeposit(session(sold))).resolves.toBeUndefined();
    expect(await depositRows(["cs_1"])).toEqual([]);
  });
});

describe("a seat's opening, for the welcome page and the emails", () => {
  const row = {
    checkout_session_id: "cs_1",
    program_id: MAY.id,
    cohort_id: null,
    start_day: MAY.startDate,
    paid_at: "2026-12-29T00:00:00.000Z",
    paid_in_full_at: null as string | null,
    opens_at: null as string | null,
    full_month_before: false,
  };
  const now = new Date("2026-12-29T00:00:00.000Z");

  it("is two weeks before its cohort's first class", async () => {
    t.answer = () => ({ data: [row] });
    expect(await seatOpening("cs_1", now)).toEqual({
      open: false,
      at: "2027-02-15T06:00:00.000Z",
    });
  });

  it("is now once it has opened, whatever its cohort's day is since", async () => {
    t.answer = () => ({ data: [{ ...row, opens_at: "2026-12-28T06:00:00+00:00" }] });
    expect(await seatOpening("cs_1", now)).toEqual({ open: true });
  });

  it("is now for a seat with no row, no checkout, or a deposit of the earlier terms paid up", async () => {
    t.answer = () => ({ data: [] });
    expect(await seatOpening("cs_1", now)).toEqual({ open: true });
    expect(await seatOpening(null, now)).toEqual({ open: true });
    t.answer = () => ({ data: [{ ...row, paid_in_full_at: "2026-12-30T00:00:00.000Z" }] });
    expect(await seatOpening("cs_1", now)).toEqual({ open: true });
  });
});

describe("the first class day of a class paid for in the app", () => {
  const placed = { id: "c1", satDate: "2028-08-26", joinedAt: "2026-12-29T00:00:00.000Z" };

  it("is its first session, for a class whose SAT is not on sale", async () => {
    t.answer = () => ({ data: [{ scheduled_start: "2027-06-14T23:00:00.000Z" }] });
    expect(await classStartDay(null, placed)).toBe("2027-06-14");
  });

  it("is the day on sale when the session cannot be read, or none is planned", async () => {
    t.answer = () => ({ error: { message: "down" } });
    expect(await classStartDay(MAY.id, { ...placed, satDate: MAY.satDate })).toBe(MAY.startDate);
    t.answer = () => ({ data: [] });
    expect(await classStartDay(null, placed)).toBeNull();
  });
});

describe("keeping the opening moment", () => {
  const now = new Date("2027-02-10T12:00:00.000Z");
  const row: DepositRow = {
    checkout_session_id: "cs_1",
    program_id: MAY.id,
    cohort_id: null,
    start_day: MAY.startDate,
    paid_at: "2026-12-29T00:00:00.000Z",
    paid_in_full_at: null,
    opens_at: "2027-02-15T06:00:00+00:00",
    full_month_before: false,
  };
  /** The student is in a class whose first session is this day. */
  const classStarts = (day: string) => {
    t.answer = (op) =>
      op.table === "users"
        ? { data: { id: "u1" } }
        : op.table === "cohort_members"
          ? {
              data: [
                {
                  cohort_id: "c1",
                  joined_at: "2027-01-10T00:00:00.000Z",
                  cohort: { tier: "small_group", sat_date: MAY.satDate },
                },
              ],
            }
          : op.table === "sessions"
            ? { data: [{ scheduled_start: `${day}T23:00:00.000Z` }] }
            : {};
  };
  const written = () => t.ops.filter((op) => op.action === "update").map((op) => op.payload);

  it("follows a class that moves before the opening", async () => {
    classStarts("2027-03-16");
    await keepOpenings("s1", [row], now);
    expect(written()).toEqual([{ opens_at: "2027-03-02T06:00:00.000Z" }]);
  });

  it("follows it for a seat paid in full too, and one paid up since", async () => {
    classStarts("2027-04-05");
    const full = { ...row, paid_in_full_at: row.paid_at, full_month_before: true };
    await keepOpenings("s1", [full], now);
    expect(written()).toEqual([{ opens_at: "2027-03-05T06:00:00.000Z" }]);
  });

  it("writes nothing when the day is the same", async () => {
    classStarts("2027-03-02");
    await keepOpenings("s1", [row], now);
    expect(written()).toEqual([]);
  });

  it("never changes after the opening, or once paid up on the earlier terms", async () => {
    classStarts("2027-03-16");
    await keepOpenings("s1", [row], new Date("2027-02-20T12:00:00.000Z"));
    await keepOpenings("s1", [{ ...row, paid_in_full_at: row.paid_at }], now);
    expect(t.ops).toEqual([]);
  });
});
