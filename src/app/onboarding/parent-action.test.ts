// "I'm a parent" at sign-up turns the signed-in account into a parent account. An admin only
// viewing as someone must not turn THAT person's account into a parent: refused, nothing written.
import { beforeEach, describe, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({ viewing: false, unused: true, became: [] as string[] }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "admin_real" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) =>
    s.viewing
      ? { clerkId: "viewed_student", isImpersonating: true, realClerkId: id }
      : { clerkId: id, isImpersonating: false },
}));
vi.mock("@/lib/parent/account", () => ({
  becomeParent: async (clerkId: string) => {
    s.became.push(clerkId);
    return { ok: true };
  },
}));

vi.mock("@/lib/auth/ensure-user", () => ({
  ensureUserRow: async (clerkId: string) => void s.became.push(`record:${clerkId}`),
}));
vi.mock("@/lib/parent/back-to-student", () => ({
  becomeStudent: async (clerkId: string) => {
    s.became.push(`student:${clerkId}`);
    return s.unused;
  },
}));

import { startParentAccountAction, startStudentAccountAction } from "./parent-action";

describe("startStudentAccountAction", () => {
  it("takes the wrong card back, says so when it is too late, and is refused while viewing", async () => {
    expect(await startStudentAccountAction()).toEqual({ ok: true });
    // a new account has no record until this answer
    expect(s.became).toEqual(["record:admin_real", "student:admin_real"]);
    s.became = [];
    s.unused = false;
    expect(await startStudentAccountAction()).toHaveProperty("error");
    expect(s.became).toEqual(["record:admin_real", "student:admin_real"]);
    s.viewing = true;
    expect(await startStudentAccountAction()).toHaveProperty("error");
    expect(s.became).toHaveLength(2);
  });
});

beforeEach(() => {
  s.unused = true;
  s.viewing = false;
  s.became = [];
});

describe("startParentAccountAction", () => {
  it("makes the signed-in person a parent", async () => {
    expect(await startParentAccountAction()).toEqual({ ok: true });
    expect(s.became).toEqual(["admin_real"]);
  });
  it("is refused while an admin views as someone, and writes nothing", async () => {
    s.viewing = true;
    const r = await startParentAccountAction();
    expect(r).toEqual({ error: "You're viewing as someone else, so nothing can be changed." });
    expect(s.became).toEqual([]);
  });
});
