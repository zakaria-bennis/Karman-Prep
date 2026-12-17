// A parent's own link (/join/student) connects a student only on Pro, Cohort or Private
// (src/lib/parent/plan-rule.ts). On Free or Practice nothing is written and the invite stays open.
import { beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "a".repeat(43);
const plan = { ok: false };
const acceptStudentInvite = vi.fn(async () => ({ outcome: "linked" }));
const redirect = vi.fn((to: string) => {
  throw new Error(`redirect:${to}`);
});

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({ cookies: async () => ({ delete: vi.fn() }) }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_kid" }) }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: vi.fn() }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async () => ({ clerkId: "user_kid", isImpersonating: false }),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { id: "kid", role: "student" } }) }),
      }),
    }),
  }),
}));
vi.mock("@/lib/parent/plan-gate", () => ({ mayConnectParent: async () => plan.ok }));
vi.mock("@/lib/parent/student-invites", () => ({
  acceptStudentInvite,
  declineStudentInvite: vi.fn(),
}));

const { acceptStudentInviteAction } = await import("./actions");
const form = () => {
  const f = new FormData();
  f.set("token", TOKEN);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("a parent's own link and the student's plan", () => {
  it("connects nothing on Free or Practice and says why on the same page", async () => {
    plan.ok = false;
    await expect(acceptStudentInviteAction(form())).rejects.toThrow(
      `redirect:/join/student/${TOKEN}?error=plan`
    );
    expect(acceptStudentInvite).not.toHaveBeenCalled();
  });

  it("connects on Pro, Cohort or Private", async () => {
    plan.ok = true;
    await expect(acceptStudentInviteAction(form())).rejects.toThrow("redirect:/learn/tests");
    expect(acceptStudentInvite).toHaveBeenCalledOnce();
  });
});
