import { beforeEach, describe, expect, it, vi } from "vitest";

const c = vi.hoisted(() => ({
  user: null as null | { role: string; email: string },
  plans: [] as { kind: string; planId: string }[],
  result: { ok: false, reason: "no_subscription" } as { ok: boolean; reason?: string },
}));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: vi.fn(async () => undefined) }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ sources: c.plans }) }));
vi.mock("./server", () => ({ affiliateDeps: { store: { userByClerkId: async () => c.user } } }));
vi.mock("./service", () => ({ activateAffiliateTutor: async () => c.result }));
import { CHECKS, tutorWelcome } from "./welcome";

const typed = { fromStripe: false, checks: 0 };
const back = { fromStripe: true, checks: 0 };
beforeEach(() => {
  c.user = { role: "student", email: "a@b.co" };
  c.plans = [];
  c.result = { ok: false, reason: "no_subscription" };
});

describe("which screen the tutor's welcome shows", () => {
  it("opens the portal only when the subscription says so, never because of the address", async () => {
    expect((await tutorWelcome("u", back)).state).not.toBe("open");
    c.result = { ok: true };
    expect(await tutorWelcome("u", typed)).toEqual({ state: "open" });
  });

  it("names a parent's, a team's, and a student's account that holds a plan", async () => {
    c.result = { ok: false, reason: "wrong_account" };
    for (const [role, as] of [
      ["parent", "parent"],
      ["tutor", "team"],
      ["admin", "team"],
    ]) {
      c.user = { role, email: "a@b.co" };
      expect(await tutorWelcome("u", back)).toEqual({ state: "refused", as, email: "a@b.co" });
    }
    c.user = { role: "student", email: "a@b.co" };
    c.result = { ok: false, reason: "no_subscription" };
    c.plans = [{ kind: "purchase", planId: "cohort" }];
    expect(await tutorWelcome("u", typed)).toMatchObject({ state: "refused", as: "student" });
  });

  it("never tells a student back from Stripe to make another account: the payment may be on its way", async () => {
    c.plans = [{ kind: "purchase", planId: "pro" }];
    expect(await tutorWelcome("u", back)).toEqual({ state: "confirming" });
    expect((await tutorWelcome("u", { ...back, checks: CHECKS })).state).toBe("late");
  });

  it("says a plan is being confirmed only to someone Stripe sent back, for about a minute", async () => {
    expect(await tutorWelcome("u", back)).toEqual({ state: "confirming" });
    expect(await tutorWelcome("u", { ...back, checks: CHECKS - 1 })).toEqual({
      state: "confirming",
    });
    const late = { state: "late", email: "a@b.co" };
    expect(await tutorWelcome("u", { ...back, checks: CHECKS })).toEqual(late);
    expect(await tutorWelcome("u", typed)).toEqual(late);
  });

  it("lets a tutor whose plan ended come back as a buyer", async () => {
    c.user = { role: "affiliate_tutor", email: "a@b.co" };
    expect(await tutorWelcome("u", back)).toEqual({ state: "confirming" });
  });

  it("says when there is no record of the account", async () => {
    c.user = null;
    expect(await tutorWelcome("u", back)).toEqual({ state: "missing" });
  });
});
