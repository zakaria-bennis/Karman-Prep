// A parent's own link (/join/student, "Send the link to my student") connects a student on ANY plan,
// Free and Practice included, so the parent can then buy Private for them: a lock must never stop a
// sale (src/lib/parent/plan-rule.ts). The parent-portal lock is only on the student's own invite.
import { beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "a".repeat(43);
const KID = { id: "kid-uuid", clerkId: "user_kid" };
const acceptStudentInvite = vi.fn(async () => ({ outcome: "linked" }));
const getPlan = vi.fn(async () => ({ planId: "free" }));
const mayConnectParent = vi.fn(async () => false);
const redirect = vi.fn((to: string) => {
  throw new Error(`redirect:${to}`);
});

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({ cookies: async () => ({ delete: vi.fn() }) }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: KID.clerkId }) }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: vi.fn() }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async () => ({ clerkId: KID.clerkId, isImpersonating: false }),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { id: KID.id, role: "student" } }) }),
      }),
    }),
  }),
}));
const next = vi.hoisted(() => ({ to: "/learn/diagnostic" }));
vi.mock("@/lib/parent/after-invite", () => ({ afterInvite: async () => next.to }));
vi.mock("@/lib/plans/resolve", () => ({ getPlan }));
vi.mock("@/lib/parent/plan-gate", () => ({ mayConnectParent }));
vi.mock("@/lib/parent/student-invites", () => ({
  acceptStudentInvite,
  declineStudentInvite: vi.fn(),
}));

const { acceptStudentInviteAction } = await import("./actions");
const { pickStudent } = await import("@/lib/checkout/for-student");
const form = () => {
  const f = new FormData();
  f.set("token", TOKEN);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("a parent of a Free student, from the parent's own side", () => {
  it("connects the student and never asks the plan", async () => {
    await expect(acceptStudentInviteAction(form())).rejects.toThrow("redirect:/learn/diagnostic");
    expect(acceptStudentInvite).toHaveBeenCalledWith(TOKEN, { id: KID.id, role: "student" });
    expect(mayConnectParent).not.toHaveBeenCalled();
    expect(getPlan).not.toHaveBeenCalled();
  });

  it("sends a student who already has a plan to their portal, not to the free test (G161)", async () => {
    next.to = "/dashboard/student";
    await expect(acceptStudentInviteAction(form())).rejects.toThrow("redirect:/dashboard/student");
    next.to = "/learn/diagnostic";
  });

  it("then reaches the Private purchase for that student", () => {
    // once connected, the parent's checkout puts the hours on this student's account
    expect(pickStudent([KID], "private-10", undefined)).toEqual({
      ok: true,
      clerkId: KID.clerkId,
      studentId: KID.id,
    });
  });
});
