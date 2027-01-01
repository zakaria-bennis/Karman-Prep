// "Follow my student" on the paid page: only the person whose checkout was finished for that student
// becomes a parent and asks to connect. The student's link and a made-up checkout id are not enough.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  parentPaid: vi.fn(),
  becomeParent: vi.fn(async () => ({ ok: true, userId: "p1" })),
  askToConnect: vi.fn(async () => "asked"),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "c-parent" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId, isImpersonating: false }),
}));
vi.mock("@/lib/billing-portal/stripe", () => ({ appUrl: () => "https://karman.test" }));
vi.mock("@/lib/checkout/parent-pay", () => ({
  parentPaid: m.parentPaid,
  paidPath: (token: string, paid: string) => `/join/pay/${token}?paid=${paid}`,
  payStudent: async () => ({ id: "s1", clerkId: "c-kid" }),
  payerPortalUrl: vi.fn(),
  startParentPay: vi.fn(),
}));
vi.mock("@/lib/parent/account", () => ({ becomeParent: m.becomeParent }));
vi.mock("@/lib/parent/invites", () => ({ askToConnect: m.askToConnect }));
vi.mock("@/lib/checkout/payer-here", () => ({ heldPayer: vi.fn(), holdPayer: vi.fn() }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
vi.mock("@/lib/security/rate-limit", () => ({ actionIp: vi.fn(), withinLimit: vi.fn() }));

import { followAction } from "./actions";

const follow = () => {
  const form = new FormData();
  form.set("token", "tok");
  form.set("paid", "cs_test_0123456789");
  return followAction(form);
};
beforeEach(() => vi.clearAllMocks());

describe("following a student from the paid page", () => {
  it.each([false, { state: "refused" }])(
    "asks nothing of the student when nothing was paid (%o)",
    async (answer) => {
      m.parentPaid.mockResolvedValue(answer);
      await expect(follow()).rejects.toThrow("to /join/pay/tok?paid=cs_test_0123456789");
      expect(m.becomeParent).not.toHaveBeenCalled();
      expect(m.askToConnect).not.toHaveBeenCalled();
    }
  );

  it.each(["paid", "clearing"])("asks the student once the checkout is %s", async (state) => {
    m.parentPaid.mockResolvedValue({ state });
    await expect(follow()).rejects.toThrow("to /dashboard/parent");
    expect(m.askToConnect).toHaveBeenCalledWith("s1", "p1");
  });
});
