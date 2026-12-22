// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  auth: vi.fn(),
  effective: vi.fn(),
  user: vi.fn(),
  plan: vi.fn(),
  settings: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: mock.auth }));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveClerkId: mock.effective }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () => ({ maybeSingle: table === "student_settings" ? mock.settings : mock.user }),
      }),
    }),
  }),
}));
vi.mock("@/lib/plans/resolve", () => ({ getPlan: mock.plan }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: vi.fn() }));
vi.mock("@/lib/integrity/guard-off", () => ({ quizGuardOff: async () => false }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
import ViewAsBanner from "@/components/admin/ViewAsBanner";
import { AskBarOn } from "@/components/learn/quiz-shell/explain/ask-state";
import { QuizGuardOff } from "@/components/learn/quiz-shell/guard-off";
import { RemixOn } from "@/components/learn/remix/remix-on";
import { StudentModeScript } from "./_portal/StudentModeScript";
import StudentDashboardLayout from "./layout";

/** What costs money per use is off here, as on any server that has not switched it on. */
const told = (type: unknown, children: unknown) =>
  expect.objectContaining({ type, props: expect.objectContaining({ on: false, children }) });

/** Let in: the page, under the admin's "viewing as" notice (drawn only while an admin views as someone). */
const LETS_IN = {
  props: {
    children: [
      expect.objectContaining({ type: StudentModeScript }),
      expect.objectContaining({ type: ViewAsBanner }),
      // the page, inside the quiz's screenshot guard switch (guarded unless the server lets it off)
      expect.objectContaining({
        type: QuizGuardOff,
        props: expect.objectContaining({
          off: false,
          children: told(AskBarOn, told(RemixOn, "student")),
        }),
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
  mock.settings.mockResolvedValue({ data: null });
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
    mock.settings.mockResolvedValue({ data: { prefs: { theme: "light" }, welcomed_at: null } });
    expect(await modeOf()).toBe(false);
  });
  it("takes a dark choice from the account", async () => {
    mock.settings.mockResolvedValue({ data: { prefs: { theme: "dark" }, welcomed_at: null } });
    expect(await modeOf()).toBe(true);
  });
  it("is dark when the account keeps no choice, as the portal is", async () => {
    expect(await modeOf()).toBe(true);
  });
  it("is dark when the settings cannot be read, as the portal is", async () => {
    mock.settings.mockRejectedValue(new Error("down"));
    expect(await modeOf()).toBe(true);
  });
  it("starts the settings read beside the account read, not after it", async () => {
    let answer: (v: unknown) => void = () => {};
    mock.settings.mockClear();
    mock.user.mockReturnValue(new Promise((r) => (answer = r)));
    const out = StudentDashboardLayout({ children: "student" });
    await new Promise((r) => setTimeout(r, 0));
    expect(mock.settings).toHaveBeenCalled();
    answer({ data: { id: "u1", role: "student", onboarding_completed_at: "2026-10-06" } });
    await expect(out).resolves.toMatchObject(LETS_IN);
  });
  it("follows the student's account while an admin views as them", async () => {
    mock.effective.mockResolvedValue({ clerkId: "synthetic", isImpersonating: true });
    mock.settings.mockResolvedValue({ data: { prefs: { theme: "light" }, welcomed_at: null } });
    expect(await modeOf()).toBe(false);
  });
});
