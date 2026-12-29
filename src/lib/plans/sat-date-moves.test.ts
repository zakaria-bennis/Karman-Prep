// The record of the SAT date's changes, written by the one writer of the date. Invented rows only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ db: null as unknown as { client: unknown; tables: never } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => m.db.client }));
vi.mock("@/lib/onboarding/sat-date-check", () => ({ savedTestDateProblem: async () => null }));
vi.mock("@/lib/checkout/package-rules", () => ({ endKeptPlans: vi.fn(async () => []) }));

import { saveSatDates } from "@/lib/student/sat-dates";
import { satDateMovesOf } from "./sat-date-moves";

type Rows = Record<string, Record<string, unknown>[]>;
let rows: Rows;
const world = (fails?: (table: string) => boolean) => {
  m.db = memorySupabase(rows, { fails }) as never;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-10T18:00:00Z") });
  rows = {
    users: [
      { id: "u-kid", clerk_id: "kid", role: "student", sat_test_date: "2027-03-06" },
      { id: "u-tutor", clerk_id: "tutor", role: "tutor" },
      { id: "u-outside", clerk_id: "outside", role: "affiliate_tutor" },
    ],
    student_test_dates: [],
    sat_date_moves: [],
  };
  world();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const save = (testDate: string | null, by?: string) =>
  saveSatDates("kid", testDate ? [testDate] : [], Date.now(), by);
const kept = () => rows.sat_date_moves.map((r) => [r.from_date, r.to_date, r.agreed_by]);

describe("the record of a student's SAT dates", () => {
  it("keeps every change of the next date, and nothing when it stays", async () => {
    await save("2027-03-06");
    expect(kept()).toEqual([]);
    await save("2027-05-01");
    await save(null);
    expect(kept()).toEqual([
      ["2027-03-06", "2027-05-01", null],
      ["2027-05-01", null, null],
    ]);
  });

  it("a Karman tutor's date is agreed to; an outside tutor's is not", async () => {
    await save("2027-05-01", "u-tutor");
    await save("2027-06-05", "u-outside");
    expect(kept()).toEqual([
      ["2027-03-06", "2027-05-01", "u-tutor"],
      ["2027-05-01", "2027-06-05", null],
    ]);
  });

  it("a date the tutor had already added to the list is agreed to when it comes next", async () => {
    rows.student_test_dates.push({
      id: "d1",
      user_id: "u-kid",
      test_date: "2027-05-01",
      source: "tutor",
      added_by: "u-tutor",
      removed_at: null,
    });
    await save("2027-05-01");
    expect(kept()).toEqual([["2027-03-06", "2027-05-01", "u-tutor"]]);
  });

  it("the date is saved all the same when the record cannot be kept", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { client } = m.db as { client: { from: (t: string) => unknown } };
    m.db = {
      client: {
        from: (t: string) =>
          t === "sat_date_moves"
            ? { insert: async () => ({ error: { message: "no such table" } }) }
            : client.from(t),
      },
    } as never;
    expect((await save("2027-05-01")).ok).toBe(true);
    expect(rows.users[0].sat_test_date).toBe("2027-05-01");
  });

  it("reads back oldest first by student; nothing when it cannot be read", async () => {
    await save("2027-05-01");
    await save("2027-06-05");
    rows.sat_date_moves.forEach((r, i) => Object.assign(r, { id: i, saved_at: "2026-12-10" }));
    const read = async () => satDateMovesOf(m.db.client as never, ["kid", "other"]);
    expect((await read()).get("kid")?.map((x) => x.to)).toEqual(["2027-05-01", "2027-06-05"]);
    expect((await read()).has("other")).toBe(false);
    vi.spyOn(console, "error").mockImplementation(() => {});
    world((t) => t === "sat_date_moves");
    expect((await read()).size).toBe(0);
  });
});
