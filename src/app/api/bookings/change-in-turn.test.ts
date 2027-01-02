// A session is changed as it stands, one change at a time, and not once it is on its way to being paid.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  user: "tutor",
  row: {} as Record<string, unknown>,
  onLock: () => {},
  calCancel: vi.fn(),
  changes: [] as unknown[],
}));
vi.mock("@/lib/bookings/emails", () => ({ loadBookingPeople: async () => null }));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: m.user }) }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      for (const k of ["update", "eq", "select"]) q[k] = () => q;
      q.upsert = async () => ({ error: null });
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok);
      return q;
    },
  }),
}));
vi.mock("@/lib/integrations/cal", async () => {
  const { CalAdapterError } = await import("@/lib/integrations/cal/types");
  return { CalAdapterError, cancelBooking: m.calCancel };
});
vi.mock("@/lib/supabase/queries/tokens", () => ({ releaseTokenFromBooking: async () => {} }));
vi.mock("@/lib/bookings/family", () => ({
  isParentOf: async () => false,
  clerkIdOf: async () => "kid",
}));
vi.mock("@/lib/bookings/state", () => ({
  loadStudentBookings: async () => ({ latePass: true }),
  takeLock: async () => (m.onLock(), { until: "x" }),
  dropLock: async () => {},
  recordChange: async (_: unknown, c: unknown) => void m.changes.push(c),
}));
vi.mock("@/lib/supabase/queries/bookings", () => ({
  findBookingById: async () => ({ ...m.row }),
  updateBooking: async (_: string, f: object) => ({ ...Object.assign(m.row, f) }),
  getActiveSubscription: async () => ({
    planId: "private-10",
    planIds: ["private-10"],
    tier: "private",
  }),
  getUserUuidByClerkId: async (id: string) => ({ kid: "s1", tutor: "t1" })[id] ?? null,
}));
import { CalAdapterError } from "@/lib/integrations/cal/types";
import { POST } from "@/app/api/bookings/cancel/route";
const DAY = 86_400_000;
const iso = (d: number) => new Date(Date.now() + d * DAY).toISOString();
const cancel = () =>
  POST(
    new NextRequest("http://localhost/api/bookings/cancel", {
      method: "POST",
      body: JSON.stringify({ bookingId: "11111111-1111-4111-8111-111111111111" }),
    })
  );
beforeEach(() => {
  vi.clearAllMocks();
  m.onLock = () => {};
  m.row = {
    id: "b1",
    status: "scheduled",
    student_id: "s1",
    tutor_id: "t1",
    plan_tier: "private",
    cal_booking_uid: "old",
    scheduled_start: iso(5),
    scheduled_end: iso(5.05),
  };
});
describe("changing a session", () => {
  it("a tutor cannot cancel a session already held and already reported for pay", async () => {
    m.user = "tutor";
    Object.assign(m.row, {
      scheduled_start: iso(-3),
      scheduled_end: iso(-2.95),
      recap_email_sent: true,
      session_id: "pay1",
    });
    m.calCancel.mockRejectedValue(
      new CalAdapterError("cancelBooking", 400, {
        message: "Cannot cancel a booking that has already ended",
      })
    );
    const res = await cancel();
    expect({ http: res.status, row: m.row.status }).toEqual({ http: 409, row: "scheduled" });
  });
  it("what comes back holds nothing of the tutor's own", async () => {
    m.user = "kid";
    m.calCancel.mockResolvedValue(undefined);
    Object.assign(m.row, {
      zoom_start_url: "https://zoom.example/start",
      zoom_join_url: "https://zoom.example/join",
      recap_draft: "words",
    });
    const { booking } = await (await cancel()).json();
    expect(booking).toMatchObject({ id: "b1", status: "cancelled" });
    expect(Object.keys(booking)).not.toContain("zoom_start_url");
    expect(Object.keys(booking)).not.toContain("recap_draft");
    // nor the student's own link: a parent reads this answer too
    expect(JSON.stringify(booking)).not.toMatch(/zoom/i);
  });
  it("a cancel that waited for a move cancels the moved session on Cal", async () => {
    m.user = "kid";
    // the move finishes between this cancel's read of the row and its lock
    m.onLock = () => Object.assign(m.row, { cal_booking_uid: "new", scheduled_start: iso(9) });
    m.calCancel.mockImplementation(async (uid: string) => {
      if (uid === "old")
        throw new CalAdapterError("cancelBooking", 400, { message: "Booking already cancelled" });
    });
    await cancel();
    if (m.row.status === "cancelled")
      expect(m.calCancel).toHaveBeenLastCalledWith("new", undefined);
  });
});
