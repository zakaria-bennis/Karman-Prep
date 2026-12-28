// Who may cancel a Private session: the student, a parent connected to them, or the tutor. A parent's
// cancel is decided on the student's own plan and hours, by the student's rules.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
const isParentOf = vi.hoisted(() => vi.fn());
const plan = vi.hoisted(() => vi.fn());
const ledger = vi.hoisted(() => vi.fn());
const carryOutCancel = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({ auth }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/bookings/family", () => ({ isParentOf, clerkIdOf: async () => "kid" }));
vi.mock("@/lib/bookings/cancel", () => ({ carryOutCancel }));
vi.mock("@/lib/bookings/state", () => ({
  loadStudentBookings: ledger,
  takeLock: async () => ({ until: "x" }),
  dropLock: async () => {},
}));
const at = vi.hoisted(() => ({ start: "" }));
const IN_DAYS = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
vi.mock("@/lib/supabase/queries/bookings", () => ({
  findBookingById: async () => ({
    id: "b1",
    status: "scheduled",
    student_id: "s1",
    tutor_id: "t1",
    plan_tier: "private",
    scheduled_start: at.start,
  }),
  getActiveSubscription: plan,
  getUserUuidByClerkId: async (id: string) =>
    ({ kid: "s1", mom: "p1", tutor: "t1", stranger: "x9" })[id] ?? null,
}));

import { POST } from "./cancel/route";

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
  isParentOf.mockImplementation(async (_: unknown, parent: string) => parent === "p1");
  plan.mockResolvedValue({ planId: "private-20", tier: "private" });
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
