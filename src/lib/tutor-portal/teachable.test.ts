// teachable gives the same answer as mayTeach for every student, reading a staff tutor's students
// once (the roster's dishonesty note, 2026-12-17). Invented ids only.
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ scope: vi.fn(), affiliate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: vi.fn() }));
vi.mock("@/lib/supabase/queries/tutor", () => ({ fetchTutorScope: m.scope }));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveClerkId: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/auth/account-read", () => ({ readAccount: vi.fn() }));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ resolveAffiliateManagement: m.affiliate }));

import { mayTeach, teachable, type TutorCaller } from "./access";

const caller = (role: TutorCaller["role"]) =>
  ({ clerkId: "t", userId: "u", role, readOnly: false }) as unknown as TutorCaller;
const ids = ["a", "b", "c"];

describe("teachable", () => {
  it("agrees with mayTeach for an admin, a tutor and an affiliate tutor", async () => {
    m.scope.mockResolvedValue({ studentClerkIds: ["a", "c"] });
    m.affiliate.mockImplementation(async (_d: unknown, x: { studentClerkId: string }) => ({
      allowed: x.studentClerkId !== "c",
      // "a" is on the code of a tutor whose plan has ended
      capabilities: new Set(
        x.studentClerkId === "b" ? ["view_roster", "view_progress"] : ["view_roster", "remove"]
      ),
    }));
    for (const role of ["admin", "tutor", "affiliate_tutor"] as const) {
      const one = [];
      for (const id of ids) if (await mayTeach(caller(role), id)) one.push(id);
      expect(await teachable(caller(role), ids), role).toEqual(one);
    }
  });

  it("leaves a tutor whose plan has ended the names on their code, and no student's work", async () => {
    expect(await mayTeach(caller("affiliate_tutor"), "a")).toBe(false);
    expect(await mayTeach(caller("affiliate_tutor"), "b")).toBe(true);
  });

  it("reads a staff tutor's students once", async () => {
    m.scope.mockClear();
    m.scope.mockResolvedValue({ studentClerkIds: ["a"] });
    expect(await teachable(caller("tutor"), ids)).toEqual(["a"]);
    expect(m.scope).toHaveBeenCalledTimes(1);
  });
});
