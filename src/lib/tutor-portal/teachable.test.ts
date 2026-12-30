// teachable gives the same answer as mayTeach for every student, reading a staff tutor's students
// once (the roster's dishonesty note, 2026-12-17). Invented ids only.
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ scope: vi.fn(), affiliate: vi.fn(), group: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: vi.fn() }));
vi.mock("@/lib/supabase/queries/tutor", () => ({ fetchTutorScope: m.scope }));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveClerkId: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/auth/account-read", () => ({ readAccount: vi.fn() }));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({
  resolveAffiliateManagement: m.affiliate,
  getAffiliateOverview: m.group,
}));

import { assignable, mayTeach, teachable, type TutorCaller } from "./access";

const caller = (role: TutorCaller["role"]) =>
  ({ clerkId: "t", userId: "u", role, readOnly: false }) as unknown as TutorCaller;
const ids = ["a", "b", "c"];
/** The students on the code, and what the plan lets the tutor do. */
const group = (students: string[], rights: string[]) => ({
  capabilities: new Set(rights),
  students: students.map((clerkId) => ({ student: { clerkId, role: "student" } })),
});
const RUNNING = ["view_roster", "view_progress", "assign", "remove"];

describe("teachable", () => {
  it("agrees with mayTeach for an admin, a tutor and an affiliate tutor", async () => {
    m.scope.mockResolvedValue({ studentClerkIds: ["a", "c"] });
    m.group.mockResolvedValue(group(["a", "b"], RUNNING));
    m.affiliate.mockImplementation(async (_d: unknown, x: { studentClerkId: string }) => ({
      allowed: x.studentClerkId !== "c",
      capabilities: new Set(x.studentClerkId === "c" ? [] : RUNNING),
    }));
    for (const role of ["admin", "tutor", "affiliate_tutor"] as const) {
      const one = [];
      for (const id of ids) if (await mayTeach(caller(role), id)) one.push(id);
      expect(await teachable(caller(role), ids), role).toEqual(one);
    }
  });

  it("leaves a tutor whose plan has ended the names on their code, and no student's work", async () => {
    const ended = ["view_roster", "remove"];
    m.affiliate.mockResolvedValue({ allowed: true, capabilities: new Set(ended) });
    m.group.mockResolvedValue(group(ids, ended));
    expect(await mayTeach(caller("affiliate_tutor"), "a")).toBe(false);
    expect(await teachable(caller("affiliate_tutor"), ids)).toEqual([]);
  });

  it("reads a full code once, to see its students and to set their homework", async () => {
    m.group.mockClear();
    m.affiliate.mockClear();
    m.group.mockResolvedValue(group(["a", "c"], RUNNING));
    const tutor = { ...caller("affiliate_tutor"), kind: "affiliate" as const };
    expect(await teachable(tutor, ids)).toEqual(["a", "c"]);
    expect(await assignable(tutor, ids)).toEqual(["a", "c"]);
    expect(m.group).toHaveBeenCalledTimes(2);
    expect(m.affiliate).not.toHaveBeenCalled();
  });

  it("reads a staff tutor's students once", async () => {
    m.scope.mockClear();
    m.scope.mockResolvedValue({ studentClerkIds: ["a"] });
    expect(await teachable(caller("tutor"), ids)).toEqual(["a"]);
    expect(m.scope).toHaveBeenCalledTimes(1);
  });
});
