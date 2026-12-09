import { describe, expect, it, vi } from "vitest";

/**
 * A booking, cancel or move decides on the student's ledger. A read that fails is refused for those
 * (an empty ledger means every hour free and the free late change unused); the Schedule page still
 * reads it as empty, and a table this database does not have yet never blocks anything.
 */
vi.mock("server-only", () => ({}));

import { loadStudentBookings } from "./state";

type Failure = { message: string; code?: string } | null;

/** A database whose reads of `failing` answer with `error`; every other read is empty. */
function fakeDb(failing: string, error: Failure) {
  return {
    from(table: string) {
      const answer = {
        data: table === failing ? null : [],
        error: table === failing ? error : null,
      };
      const chain: Record<string, unknown> = {};
      for (const k of ["select", "eq", "in", "is", "lte", "gte", "order", "limit"])
        chain[k] = () => chain;
      chain.then = (ok: (v: unknown) => unknown) => Promise.resolve(answer).then(ok);
      return chain;
    },
  } as never;
}

const who = { studentUuid: "s1", clerkId: "c1", pack: "private-10" as const };
const now = Date.parse("2026-12-09T15:00:00Z");

describe("loadStudentBookings", () => {
  it.each(["bookings", "booking_changes", "private_hour_purchases", "plan_grants"])(
    "a failed read of %s refuses a decision",
    async (table) => {
      const db = fakeDb(table, { message: "connection reset", code: "08006" });
      await expect(loadStudentBookings(db, who, now, { strict: true })).rejects.toThrow(
        "could not be read"
      );
    }
  );

  it("the Schedule page still reads a failed read as empty", async () => {
    const db = fakeDb("bookings", { message: "connection reset", code: "08006" });
    await expect(loadStudentBookings(db, who, now)).resolves.toMatchObject({ bookings: [] });
  });

  it("a table this database does not have yet blocks nothing", async () => {
    const db = fakeDb("booking_changes", {
      message: 'relation "booking_changes" does not exist',
      code: "42P01",
    });
    await expect(loadStudentBookings(db, who, now, { strict: true })).resolves.toMatchObject({
      latePass: true,
    });
  });

  it("a missing column is a real fault, refused like any other failed read", async () => {
    const db = fakeDb("bookings", {
      message: "column bookings.credit_forfeited does not exist",
      code: "42703",
    });
    await expect(loadStudentBookings(db, who, now, { strict: true })).rejects.toThrow(
      "could not be read"
    );
  });
});
