// Only a signed-in student who books their own sessions can set the tutor setup email off.
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
const alertTutorSetup = vi.hoisted(() => vi.fn(async () => true));
const plan = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({ auth }));
vi.mock("@/lib/bookings/setup-alert", () => ({ alertTutorSetup }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
const family = vi.hoisted(() => vi.fn());
vi.mock("@/lib/bookings/family", () => ({ bookingFor: family }));
vi.mock("@/lib/supabase/queries/bookings", () => ({
  canSelfBook: (tier: string) => tier === "private",
  getActiveSubscription: plan,
}));

import { NextRequest } from "next/server";
import { POST } from "./route";

const CHILD = "7d1f0a52-3c1e-4b7a-9d53-0b8f6a2c9e11";
const post = (body?: unknown) =>
  POST(
    new NextRequest("http://localhost/api/bookings/setup-needed", {
      method: "POST",
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  );

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ userId: "student_clerk" });
  family.mockResolvedValue({ studentUuid: "s1", clerkId: "student_clerk" });
  plan.mockResolvedValue({ tier: "private", planId: "private-10" });
});

describe("POST /api/bookings/setup-needed", () => {
  it("refuses someone signed out", async () => {
    auth.mockResolvedValue({ userId: null });
    expect((await post()).status).toBe(401);
    expect(alertTutorSetup).not.toHaveBeenCalled();
  });

  it("does nothing for an account with no Private sessions (an admin viewing a student)", async () => {
    plan.mockResolvedValue(null);
    expect((await post()).status).toBe(200);
    expect(alertTutorSetup).not.toHaveBeenCalled();
  });

  it("alerts for the signed-in Private student", async () => {
    expect((await post()).status).toBe(200);
    expect(alertTutorSetup).toHaveBeenCalledWith(expect.anything(), "s1");
  });

  it("alerts for a parent's own student, and for nobody else's", async () => {
    family.mockResolvedValue({ studentUuid: CHILD, clerkId: "child_clerk" });
    await post({ studentId: CHILD });
    expect(family).toHaveBeenCalledWith(expect.anything(), "student_clerk", CHILD);
    expect(plan).toHaveBeenCalledWith("child_clerk");
    expect(alertTutorSetup).toHaveBeenCalledWith(expect.anything(), CHILD);

    alertTutorSetup.mockClear();
    family.mockResolvedValue(null);
    expect((await post({ studentId: CHILD })).status).toBe(200);
    expect(alertTutorSetup).not.toHaveBeenCalled();
  });
});
