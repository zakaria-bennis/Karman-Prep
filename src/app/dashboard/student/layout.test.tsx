// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  auth: vi.fn(),
  effective: vi.fn(),
  user: vi.fn(),
  plan: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: mock.auth }));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveClerkId: mock.effective }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mock.user }) }) }),
  }),
}));
vi.mock("@/lib/plans/resolve", () => ({ getPlan: mock.plan }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
import ViewAsBanner from "@/components/admin/ViewAsBanner";
import StudentDashboardLayout from "./layout";

/** Let in: the page, under the admin's "viewing as" notice (drawn only while an admin views as someone). */
const LETS_IN = {
  props: { children: [expect.objectContaining({ type: ViewAsBanner }), "student"] },
};
beforeEach(() => {
  mock.auth.mockResolvedValue({ userId: "synthetic" });
  mock.effective.mockResolvedValue({ clerkId: "synthetic", isImpersonating: false });
  mock.user.mockResolvedValue({ data: { role: "student", onboarding_completed_at: "2026-10-06" } });
  mock.plan.mockResolvedValue({ planId: "cohort", sources: [{ kind: "purchase" }] });
});
describe("student portal boundary", () => {
  it.each([
    ["parent", "/dashboard/parent"],
    ["tutor", "/tutor"],
  ])("returns %s to its portal before onboarding", async (role, path) => {
    mock.user.mockResolvedValue({ data: { role, onboarding_completed_at: null } });
    await expect(StudentDashboardLayout({ children: "student" })).rejects.toThrow(
      `redirect:${path}`
    );
  });
  it("requires sign-in", async () => {
    mock.auth.mockResolvedValue({ userId: null });
    await expect(StudentDashboardLayout({ children: "student" })).rejects.toThrow(
      "redirect:/auth/sign-in"
    );
  });
  it("lets a free account straight in, with no questionnaire", async () => {
    mock.user.mockResolvedValue({ data: { role: "student", onboarding_completed_at: null } });
    mock.plan.mockResolvedValue({ planId: "free", sources: [] });
    await expect(StudentDashboardLayout({ children: "student" })).resolves.toMatchObject(LETS_IN);
  });
  it("asks a taught plan for its questionnaire, and keeps admin read previews", async () => {
    mock.user.mockResolvedValue({ data: { role: "student", onboarding_completed_at: null } });
    await expect(StudentDashboardLayout({ children: "student" })).rejects.toThrow(
      "redirect:/onboarding/questionnaire"
    );
    mock.effective.mockResolvedValue({ clerkId: "synthetic", isImpersonating: true });
    await expect(StudentDashboardLayout({ children: "student" })).resolves.toMatchObject(LETS_IN);
  });
  it("lets a taught plan picked with the testing switch straight in, with no questionnaire", async () => {
    mock.user.mockResolvedValue({ data: { role: "student", onboarding_completed_at: null } });
    mock.plan.mockResolvedValue({ planId: "cohort", sources: [{ kind: "tester" }] });
    await expect(StudentDashboardLayout({ children: "student" })).resolves.toMatchObject(LETS_IN);
  });
});
