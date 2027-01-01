// A cancel's decision is written down before Cal is told, so Cal's own message, arriving first, cannot
// record a lost credit the site had decided not to take.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  order: [] as string[],
  intent: null as Record<string, unknown> | null,
  calFails: null as unknown,
  calZone: undefined as string | undefined,
  alert: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/cal", () => {
  class CalAdapterError extends Error {
    constructor(
      public operation: string,
      public statusCode: number,
      public body: unknown
    ) {
      super("cal");
    }
  }
  return {
    CalAdapterError,
    cancelBooking: vi.fn(async () => {
      m.order.push("cal");
      if (m.calFails) throw m.calFails;
      return { attendees: m.calZone ? [{ timeZone: m.calZone }] : [] };
    }),
  };
});
vi.mock("@/lib/supabase/queries/bookings", () => ({
  updateBooking: vi.fn(async (id: string, fields: object) => {
    m.order.push("booking");
    return { id, ...fields };
  }),
}));
vi.mock("@/lib/supabase/queries/tokens", () => ({
  releaseTokenFromBooking: vi.fn(async () => void m.order.push("token")),
}));
vi.mock("./emails", () => ({
  loadBookingPeople: vi.fn(async () => ({ student: "Leo", tutor: "Priya" })),
  emailCanceled: vi.fn(async () => void m.order.push("email")),
  fullName: (name: string) => name,
}));
vi.mock("@/lib/billing/alerts", () => ({ alertOnce: m.alert }));
vi.mock("./family", () => ({ isParentOf: async (_db: unknown, id: string) => id === "p1" }));
vi.mock("./state", () => ({ recordChange: vi.fn(async () => void m.order.push("change")) }));

import { CalAdapterError } from "@/lib/integrations/cal";
import { updateBooking, type BookingRow } from "@/lib/supabase/queries/bookings";
import { DECISION_MS, carryOutCancel, decidedCancel } from "./cancel";
import { emailCanceled, loadBookingPeople } from "./emails";
import { recordChange } from "./state";

const NOW = Date.parse("2026-12-10T12:00:00Z");
const booking = {
  id: "b1",
  student_id: "s1",
  tutor_id: "t1",
  cal_booking_uid: "uid",
  scheduled_start: "2026-12-10T20:00:00+00:00",
} as BookingRow;
const db = {
  from: () => ({
    upsert: async (row: Record<string, unknown>) => {
      m.order.push("decision");
      m.intent = row;
      return { error: null };
    },
    update: () => ({ eq: async () => ({ error: null }) }),
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: m.intent, error: null }) }) }),
  }),
} as never;
const byTutor = { booking, by: "t1", byTutor: true, late: true, usesPass: false };

beforeEach(() => {
  vi.clearAllMocks();
  m.order = [];
  m.intent = null;
  m.calFails = null;
  m.calZone = undefined;
});

describe("carrying out a cancel", () => {
  it("writes the decision down, then tells Cal, then marks the booking", async () => {
    const r = await carryOutCancel(db, byTutor, NOW);
    expect(r.ok).toBe(true);
    expect(m.order).toEqual(["decision", "cal", "booking", "token", "change", "email"]);
    expect(updateBooking).toHaveBeenCalledWith(
      "b1",
      expect.objectContaining({ status: "cancelled", credit_forfeited: false })
    );
    expect(recordChange).toHaveBeenCalledWith(
      db,
      expect.objectContaining({ byTutor: true, byUserId: "t1", usedLatePass: false })
    );
  });

  it("says who canceled, and an email that fails never takes back the cancel", async () => {
    const said = () => vi.mocked(emailCanceled).mock.calls.at(-1)![3];
    await carryOutCancel(db, byTutor, NOW);
    expect(said()).toEqual({ late: true, forfeit: false, by: "tutor" });
    await carryOutCancel(db, { ...byTutor, byTutor: false, by: "s1" }, NOW);
    expect(said().by).toBe("student");
    await carryOutCancel(db, { ...byTutor, byTutor: false, by: "p1" }, NOW);
    expect(said().by).toBe("parent");
    // an admin, on the tutor's screen or anywhere else: nobody is named
    await carryOutCancel(db, { ...byTutor, by: "admin" }, NOW);
    expect(said().by).toBeNull();
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(loadBookingPeople).mockRejectedValueOnce(new Error("down"));
    expect((await carryOutCancel(db, byTutor, NOW)).ok).toBe(true);
    // the people could not be read, so it was tried once more
    expect(said().by).toBe("tutor");
    expect(m.alert).not.toHaveBeenCalled();
    quiet.mockRestore();
  });

  it("tells the founder when the email can't go out, with or without a calendar id", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const cal_booking_uid of ["uid", null]) {
      m.alert.mockClear();
      vi.mocked(emailCanceled)
        .mockRejectedValueOnce(new Error("no queue"))
        .mockRejectedValueOnce(new Error("no queue"));
      const c = { ...byTutor, booking: { ...booking, cal_booking_uid } };
      expect((await carryOutCancel(db, c, NOW)).ok).toBe(true);
      expect(m.alert.mock.calls.map((a) => a[2].subject)).toEqual([
        "Leo with Priya: canceled, and the family may not know",
      ]);
      expect(m.alert.mock.calls[0][2].lines[0]).toContain("December 10, 2026 at 2:00 PM Central");
    }
    quiet.mockRestore();
  });

  it("says the time where the student is, as far as it is known", async () => {
    const zone = () => vi.mocked(emailCanceled).mock.calls.at(-1)![2];
    await carryOutCancel(db, byTutor, NOW);
    expect(zone()).toBeNull();
    m.calZone = "America/Denver";
    await carryOutCancel(db, byTutor, NOW);
    expect(zone()).toBe("America/Denver");
    await carryOutCancel(db, { ...byTutor, timeZone: "America/New_York" }, NOW);
    expect(zone()).toBe("America/New_York");
  });

  it("leaves the session booked when Cal refuses", async () => {
    m.calFails = new CalAdapterError("cancel", 500, "down");
    expect((await carryOutCancel(db, byTutor, NOW)).ok).toBe(false);
    expect(updateBooking).not.toHaveBeenCalled();
  });

  it("catches up when it was already canceled on Cal", async () => {
    m.calFails = new CalAdapterError("cancel", 400, { message: "Booking already cancelled" });
    expect((await carryOutCancel(db, byTutor, NOW)).ok).toBe(true);
    expect(updateBooking).toHaveBeenCalled();
  });
});

describe("Cal's message about a cancel", () => {
  it("finds the site's own decision: a tutor's late cancel costs the student nothing", async () => {
    await carryOutCancel(db, byTutor, NOW);
    expect(await decidedCancel(db, booking, NOW + 2000)).toEqual({
      withinWindow: true,
      forfeit: false,
    });
  });

  it("finds none for a cancel made on Cal itself, for a session since moved, or long after", async () => {
    expect(await decidedCancel(db, booking, NOW)).toBeNull();
    await carryOutCancel(db, byTutor, NOW);
    const moved = { ...booking, scheduled_start: "2026-12-12T20:00:00Z" };
    expect(await decidedCancel(db, moved, NOW + 2000)).toBeNull();
    expect(await decidedCancel(db, booking, NOW + DECISION_MS + 1)).toBeNull();
  });
});
