// Who may cancel a Private session: the student, a parent connected to them, or the tutor. A parent's
// cancel is decided on the student's own plan and hours, by the student's rules.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
const isParentOf = vi.hoisted(() => vi.fn());
const plan = vi.hoisted(() => vi.fn());
const ledger = vi.hoisted(() => vi.fn());
const carryOutCancel = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/bookings/emails", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/bookings/family", () => ({ isParentOf, clerkIdOf: async () => "kid" }));
vi.mock("@/lib/bookings/cancel", () => ({ carryOutCancel }));
vi.mock("@/lib/bookings/state", () => ({
  loadStudentBookings: ledger,
  othersOf: () => [],
  takeLock: async () => ({ until: "x" }),
  dropLock: async () => {},
}));
const teachesThen = vi.hoisted(() => vi.fn(async () => false));
vi.mock("@/lib/bookings/teaches", () => ({ teachesThen }));
const rescheduleBooking = vi.hoisted(() => vi.fn());
vi.mock("@/lib/integrations/cal", () => ({ rescheduleBooking, CalAdapterError: class {} }));
const at = vi.hoisted(() => ({
  start: "",
  /** The session after another press moved or canceled it, seen from the second read on. */
  then: null as Record<string, unknown> | null,
  reads: 0,
}));
const IN_DAYS = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
vi.mock("@/lib/supabase/queries/bookings", () => ({
  findBookingById: async () => ({
    id: "b1",
    status: "scheduled",
    student_id: "s1",
    tutor_id: "t1",
    plan_tier: "private",
    cal_booking_uid: "cal_1",
    reschedule_count: 0,
    scheduled_start: at.start,
    ...(at.reads++ > 0 ? at.then : {}),
  }),
  getActiveSubscription: plan,
  getUserUuidByClerkId: async (id: string) =>
    ({ kid: "s1", mom: "p1", tutor: "t1", stranger: "x9" })[id] ?? null,
}));

import { POST } from "./cancel/route";
import { POST as MOVE } from "./reschedule/route";

const cancel = (who: string) => {
  auth.mockResolvedValue({ userId: who });
  return POST(
    new NextRequest("http://localhost/api/bookings/cancel", {
      method: "POST",
      body: JSON.stringify({ bookingId: "11111111-1111-4111-8111-111111111111" }),
    })
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  at.start = IN_DAYS(5);
  at.then = null;
  at.reads = 0;
  isParentOf.mockImplementation(async (_: unknown, parent: string) => parent === "p1");
  plan.mockResolvedValue({ planId: "private-20", planIds: ["private-20"], tier: "private" });
  ledger.mockResolvedValue({ latePass: true });
  carryOutCancel.mockResolvedValue({ ok: true, booking: { id: "b1" } });
});

describe("POST /api/bookings/cancel", () => {
  it("refuses anyone who is not the family or the tutor", async () => {
    expect((await cancel("stranger")).status).toBe(403);
    expect((await cancel("nobody")).status).toBe(403);
    expect(carryOutCancel).not.toHaveBeenCalled();
  });

  it("lets a connected parent cancel, on the student's own plan and hours", async () => {
    expect((await cancel("mom")).status).toBe(200);
    expect(plan).toHaveBeenCalledWith("kid");
    expect(ledger).toHaveBeenCalledWith(
      expect.anything(),
      { studentUuid: "s1", clerkId: "kid", pack: "private-20" },
      expect.any(Number),
      { strict: true }
    );
    expect(carryOutCancel).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ by: "p1", byTutor: false })
    );
  });

  it("asks for the late pass of Private hours held beside a Cohort seat", async () => {
    plan.mockResolvedValue({
      planId: "cohort",
      planIds: ["cohort", "private-10"],
      tier: "private",
    });
    ledger.mockResolvedValue({ latePass: false });
    at.start = IN_DAYS(0.2);
    expect((await cancel("kid")).status).toBe(403);
    expect(carryOutCancel).not.toHaveBeenCalled();
    ledger.mockResolvedValue({ latePass: true });
    expect((await cancel("kid")).status).toBe(200);
    expect(carryOutCancel).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ late: true, usesPass: true })
    );
  });

  it("lets the family cancel a session left booked after the package was refunded", async () => {
    plan.mockResolvedValue(null);
    expect((await cancel("mom")).status).toBe(200);
    // tomorrow's too: no package is left, so no late pass is asked for or spent
    at.start = IN_DAYS(0.2);
    expect((await cancel("kid")).status).toBe(200);
    expect(carryOutCancel).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ late: true, usesPass: false })
    );
    expect(ledger).not.toHaveBeenCalled();
    // still only the family's own, and never one that began
    expect((await cancel("stranger")).status).toBe(403);
    at.start = IN_DAYS(-0.01);
    expect((await cancel("kid")).status).toBe(409);
  });

  it("still lets the student and the tutor", async () => {
    expect((await cancel("kid")).status).toBe(200);
    expect((await cancel("tutor")).status).toBe(200);
    expect(isParentOf).not.toHaveBeenCalled();
  });
});

describe("a press that waited for another one on the same session", () => {
  const move = (who: string) => {
    auth.mockResolvedValue({ userId: who });
    return MOVE(
      new NextRequest("http://localhost/api/bookings/reschedule", {
        method: "POST",
        body: JSON.stringify({
          bookingId: "11111111-1111-4111-8111-111111111111",
          newStart: IN_DAYS(8),
        }),
      })
    );
  };
  beforeEach(() =>
    ledger.mockResolvedValue({ latePass: true, moves: [], bookings: [], others: [] })
  );

  it("changes nothing once the session was canceled", async () => {
    at.then = { status: "cancelled" };
    expect((await cancel("kid")).status).toBe(409);
    at.reads = 0;
    expect((await move("kid")).status).toBe(409);
    expect(carryOutCancel).not.toHaveBeenCalled();
    expect(rescheduleBooking).not.toHaveBeenCalled();
  });

  it("moves Private hours held beside a Cohort seat by the package's own rules", async () => {
    plan.mockResolvedValue({
      planId: "cohort",
      planIds: ["cohort", "private-10"],
      tier: "private",
    });
    at.then = { reschedule_count: 1 };
    expect(JSON.stringify(await (await move("kid")).json())).toContain("moved");
    expect(ledger).toHaveBeenCalledWith(
      expect.anything(),
      { studentUuid: "s1", clerkId: "kid", pack: "private-10" },
      expect.any(Number),
      { strict: true }
    );
    // no package held: not theirs to move
    ledger.mockClear();
    plan.mockResolvedValue({ planId: "cohort", planIds: ["cohort"], tier: "small_group" });
    expect((await move("kid")).status).toBe(403);
    expect(ledger).not.toHaveBeenCalled();
  });

  it("never moves a session into a class or workshop of its tutor", async () => {
    teachesThen.mockResolvedValueOnce(true);
    const answer = await move("kid");
    expect(answer.status).toBe(409);
    expect(JSON.stringify(await answer.json())).toContain("no longer open");
    expect(rescheduleBooking).not.toHaveBeenCalled();
  });

  it("does not move a session a second time", async () => {
    at.then = { reschedule_count: 1 };
    const answer = await move("kid");
    expect(answer.status).toBe(403);
    expect(JSON.stringify(await answer.json())).toContain("moved");
    expect(rescheduleBooking).not.toHaveBeenCalled();
  });

  it("never moves a session for its tutor: they ask Karman", async () => {
    const answer = await move("tutor");
    expect(answer.status).toBe(403);
    expect(JSON.stringify(await answer.json())).toContain("Ask Karman");
    expect((await move("stranger")).status).toBe(403);
    expect(rescheduleBooking).not.toHaveBeenCalled();
  });

  it("changes nothing once its status went out", async () => {
    for (const who of ["kid", "tutor"]) {
      at.then = { recap_email_sent: true };
      at.reads = 0;
      expect((await cancel(who)).status).toBe(409);
    }
    at.reads = 0;
    expect((await move("kid")).status).toBe(409);

    expect(carryOutCancel).not.toHaveBeenCalled();
    expect(rescheduleBooking).not.toHaveBeenCalled();
  });

  it("cancels the session as it is now, at its new time and calendar entry", async () => {
    at.then = { cal_booking_uid: "cal_2", scheduled_start: IN_DAYS(9) };
    expect((await cancel("kid")).status).toBe(200);
    expect(carryOutCancel).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        booking: expect.objectContaining({ cal_booking_uid: "cal_2" }),
      })
    );
  });
});
