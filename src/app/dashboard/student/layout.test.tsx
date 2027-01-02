// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  auth: vi.fn(),
  effective: vi.fn(),
  user: vi.fn(),
  plan: vi.fn(),
  guard: vi.fn(async () => false),
  parts: vi.fn(async () => new Set<string>()),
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
vi.mock("@/lib/plans/request-source", () => ({ requestPlanSource: () => undefined }));
vi.mock("@/lib/student/homework", () => ({ taughtRows: async () => null }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: vi.fn() }));
vi.mock("@/lib/integrity/guard-off", () => ({ quizGuardOff: mock.guard }));
vi.mock("@/lib/ai/switches", () => ({ partsFor: mock.parts }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
import { ensureUserRow } from "@/lib/auth/ensure-user";
import ViewAsBanner from "@/components/admin/ViewAsBanner";
import { QuizTold } from "./_portal/QuizTold";
import { StudentModeScript } from "./_portal/StudentModeScript";
import StudentDashboardLayout from "./layout";

/** Let in: the page, under the admin's "viewing as" notice (drawn only while an admin views as someone). */
const LETS_IN = {
  props: {
    children: [
      expect.objectContaining({ type: StudentModeScript }),
      expect.objectContaining({ type: ViewAsBanner }),
      // the page, with what its quizzes are told, which nothing waits for
      expect.objectContaining({
        type: QuizTold,
        props: expect.objectContaining({ told: expect.any(Promise), children: "student" }),
      }),
    ],
  },
};
beforeEach(() => {
  mock.auth.mockResolvedValue({ userId: "synthetic" });
  mock.effective.mockResolvedValue({ clerkId: "synthetic", isImpersonating: false });
  mock.user.mockResolvedValue({
    data: { id: "u1", role: "student", onboarding_completed_at: "2026-10-06" },
  });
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
  it("asks a new account who it is for, and makes it nobody's student unasked", async () => {
    mock.user.mockResolvedValue({ data: null });
    mock.plan.mockResolvedValue({ planId: "free", sources: [] });
    await expect(StudentDashboardLayout({ children: "student" })).rejects.toThrow(
      "redirect:/onboarding"
    );
    expect(ensureUserRow).not.toHaveBeenCalled();
    // one that has paid for a plan is in, and has a record from now on
    mock.plan.mockResolvedValue({ planId: "pro", sources: [{ kind: "purchase" }] });
    await expect(StudentDashboardLayout({ children: "student" })).resolves.toMatchObject(LETS_IN);
    expect(ensureUserRow).toHaveBeenCalledWith("synthetic");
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

/** The account's row as the database gives it, with its settings row. */
const withPrefs = (prefs: Record<string, unknown>) => ({
  data: {
    ...{ id: "u1", role: "student", onboarding_completed_at: "2026-10-06" },
    student_settings: { prefs, welcomed_at: null },
  },
});
/** the light or dark the layout puts on the page before the loading frame paints */
const modeOf = async () => {
  const out = (await StudentDashboardLayout({ children: "student" })) as {
    props: { children: { type: unknown; props: { dark: boolean } }[] };
  };
  const script = out.props.children.find((c) => c?.type === StudentModeScript);
  return script?.props.dark;
};
describe("the student's light or dark, ahead of the loading frame", () => {
  it("takes a light choice kept only in the account (a new device, nothing in this browser)", async () => {
    mock.user.mockResolvedValue(withPrefs({ theme: "light" }));
    expect(await modeOf()).toBe(false);
  });
  it("takes a dark choice from the account", async () => {
    mock.user.mockResolvedValue(withPrefs({ theme: "dark" }));
    expect(await modeOf()).toBe(true);
  });
  it("is dark when the account keeps no choice, as the portal is", async () => {
    expect(await modeOf()).toBe(true);
  });
  it("waits for nothing the quizzes are told, so the loading frame shows with the account", async () => {
    mock.guard.mockReturnValueOnce(new Promise(() => {}));
    mock.parts.mockReturnValueOnce(new Promise(() => {}));
    await expect(StudentDashboardLayout({ children: "student" })).resolves.toMatchObject(LETS_IN);
  });
  it("follows the student's account while an admin views as them", async () => {
    mock.effective.mockResolvedValue({ clerkId: "synthetic", isImpersonating: true });
    mock.user.mockResolvedValue(withPrefs({ theme: "light" }));
    expect(await modeOf()).toBe(false);
  });
});
