// Pro, Cohort and Private come with a parent portal (founder, 2026-12-05), and so does Pro from an outside tutor's code
// (founder, 2026-12-31). The lock is only on
// MAKING an invite from Settings, on the server, whatever the screen shows. A yes to an adult already
// waiting (for example a parent who paid for the seat) is never locked: a lock must never stop a sale.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PARENT_PLAN_PROBLEM, planHasParentPortal } from "@/lib/parent/plan-rule";

const INVITE = "00000000-0000-4000-8000-0000000000aa";
const student = {
  id: "00000000-0000-4000-8000-000000000001",
  clerkId: "user_student",
  role: "student",
};
const plan = { id: "practice" as string, from: "school" };
const createInvite = vi.fn(async () => ({ ok: true, token: "t".repeat(43), code: "K7Q2MP4X" }));
const confirmInvite = vi.fn(async () => "linked");
const declineInvite = vi.fn(async () => undefined);
const getPlan = vi.fn(async () => ({ planId: plan.id, sources: [{ kind: plan.from }] }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: vi.fn() }));
vi.mock("@/lib/plans/resolve", () => ({ getPlan }));
vi.mock("@/lib/student/save-sat-date", () => ({ saveSatDate: vi.fn() }));
vi.mock("@/lib/parent/invites", () => ({
  createInvite,
  confirmInvite,
  declineInvite,
  claimsToAnswer: vi.fn(async () => []),
}));
vi.mock("@/lib/parent/student-invites", () => ({
  connectedParents: vi.fn(async () => []),
  disconnectParentStudent: vi.fn(),
}));
vi.mock("@/lib/billing-portal/stripe", () => ({ appUrl: () => "https://karmanprep.com" }));
vi.mock("./own-student", () => ({
  ownStudent: vi.fn(async () => ({ ok: true, student })),
  viewedStudent: vi.fn(async () => ({ ok: true, student })),
  mergePrefs: vi.fn(),
  portalDb: vi.fn(),
}));

const { actionAnswerParentClaim, actionParentInviteLink } = await import("./settings-actions");

beforeEach(() => {
  vi.clearAllMocks();
  plan.id = "practice";
  plan.from = "school";
});

describe("which plans have a parent portal", () => {
  it("is Pro from an outside tutor too", () => {
    expect(planHasParentPortal("practice", true)).toBe(true);
  });

  it("is Pro, Cohort and both Private packages only", () => {
    for (const id of ["pro", "cohort", "private-10", "private-20"] as const)
      expect(planHasParentPortal(id)).toBe(true);
    for (const id of ["free", "practice", "school", "tutor-affiliate", null] as const)
      expect(planHasParentPortal(id)).toBe(false);
  });
});

describe("a parent's invite, by plan", () => {
  it.each(["free", "practice", "school"])("refuses to make one on %s", async (id) => {
    plan.id = id;
    expect(await actionParentInviteLink()).toEqual({ ok: false, error: PARENT_PLAN_PROBLEM });
    expect(createInvite).not.toHaveBeenCalled();
  });

  it.each(["pro", "cohort", "private-20"])("makes one on %s", async (id) => {
    plan.id = id;
    const made = await actionParentInviteLink();
    expect(made.ok).toBe(true);
    expect(createInvite).toHaveBeenCalledWith(student.id);
  });

  it("makes one on Pro from an outside tutor's code, and not once the code gives nothing", async () => {
    plan.from = "tutor-affiliate";
    expect((await actionParentInviteLink()).ok).toBe(true);
    expect(createInvite).toHaveBeenCalledWith(student.id);
    plan.id = "free";
    expect(await actionParentInviteLink()).toEqual({ ok: false, error: PARENT_PLAN_PROBLEM });
  });

  it("refuses when the plan cannot be read", async () => {
    getPlan.mockRejectedValueOnce(new Error("down"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    plan.id = "pro";
    expect(await actionParentInviteLink()).toEqual({ ok: false, error: PARENT_PLAN_PROBLEM });
  });
});

describe("saying yes or no to an adult who opened the invite", () => {
  it.each(["free", "practice"])("connects on %s: no plan check on a yes", async (id) => {
    plan.id = id;
    expect(await actionAnswerParentClaim({ inviteId: INVITE, answer: "yes" })).toEqual({
      ok: true,
    });
    expect(confirmInvite).toHaveBeenCalledWith(INVITE, student.id);
    expect(getPlan).not.toHaveBeenCalled();
  });

  it("lets a Practice student say no, which closes the invite", async () => {
    expect(await actionAnswerParentClaim({ inviteId: INVITE, answer: "no" })).toEqual({ ok: true });
    expect(declineInvite).toHaveBeenCalledWith(INVITE, student.id);
  });

  it("connects on Pro", async () => {
    plan.id = "pro";
    expect(await actionAnswerParentClaim({ inviteId: INVITE, answer: "yes" })).toEqual({
      ok: true,
    });
    expect(confirmInvite).toHaveBeenCalledWith(INVITE, student.id);
  });
});
