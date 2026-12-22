// Only a signed-in student who books their own sessions can set the tutor setup email off.
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
const alertTutorSetup = vi.hoisted(() => vi.fn(async () => true));
const plan = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({ auth }));
vi.mock("@/lib/bookings/setup-alert", () => ({ alertTutorSetup }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/supabase/queries/bookings", () => ({
  canSelfBook: (tier: string) => tier === "private",
  getActiveSubscription: plan,
  getUserUuidByClerkId: async () => "s1",
}));

import { POST } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ userId: "student_clerk" });
  plan.mockResolvedValue({ tier: "private", planId: "private-10" });
});

describe("POST /api/bookings/setup-needed", () => {
  it("refuses someone signed out", async () => {
    auth.mockResolvedValue({ userId: null });
    expect((await POST()).status).toBe(401);
    expect(alertTutorSetup).not.toHaveBeenCalled();
  });

  it("does nothing for an account with no Private sessions (an admin viewing a student)", async () => {
    plan.mockResolvedValue(null);
    expect((await POST()).status).toBe(200);
    expect(alertTutorSetup).not.toHaveBeenCalled();
  });

  it("alerts for the signed-in Private student", async () => {
    expect((await POST()).status).toBe(200);
    expect(alertTutorSetup).toHaveBeenCalledWith(expect.anything(), "s1");
  });
});
