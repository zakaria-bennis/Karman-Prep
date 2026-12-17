import { describe, expect, it, vi } from "vitest";

/**
 * Data audit review, 2026-12-04: the answer reads throw rather than hand back part of a student's
 * answers. The portal must still open when one fails, with levels at Not started, as it did before:
 * there is no error page under /dashboard, so a throw would close the whole portal. Invented ids.
 */
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase({}).client;
  return { createAdminClient: () => db };
});
vi.mock("@/lib/student/skill-levels-server", async (actual) => ({
  ...(await actual<typeof import("@/lib/student/skill-levels-server")>()),
  loadSkillAnswers: () => Promise.reject(new Error("a page failed")),
  loadRunAnswers: () => Promise.reject(new Error("a page failed")),
}));

import { loadPortalData } from "./load";
import { studentPlan } from "@/lib/student/plan-gate";

describe("the student portal when an answer read fails", () => {
  it("still opens, every skill at Not started", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const data = await loadPortalData({
      clerkId: "user_invented_student",
      isImpersonating: false,
      userId: "00000000-0000-4000-8000-000000000001",
      firstName: "Invented",
      email: null,
      testDate: null,
      testType: null,
      plan: studentPlan("practice"),
      streak: { current: 0, longest: 0 },
      practiceDays: [],
      homeworkOpen: 0,
      hasTutor: false,
      inSchool: false,
      hasChat: false,
      showCalendar: false,
    });
    expect(Object.values(data.skills).every((s) => s.level === 0)).toBe(true);
    // and Progress says it didn't load, never "0 of 2 taken" (sweep, 2026-12-09)
    expect(data.unread).toContain("progress");
    expect(quiet).toHaveBeenCalledWith(
      expect.stringContaining("could not be read"),
      expect.any(Error)
    );
    quiet.mockRestore();
  });
});
