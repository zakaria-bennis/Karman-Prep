// A cancel's decision is written down before Cal is told, so Cal's own message, arriving first, cannot
// record a lost credit the site had decided not to take.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  order: [] as string[],
  intent: null as Record<string, unknown> | null,
  calFails: null as unknown,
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
  loadBookingPeople: vi.fn(async () => ({})),
  emailCanceled: vi.fn(async () => void m.order.push("email")),
}));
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
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(loadBookingPeople).mockRejectedValueOnce(new Error("down"));
    expect((await carryOutCancel(db, byTutor, NOW)).ok).toBe(true);
    quiet.mockRestore();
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
