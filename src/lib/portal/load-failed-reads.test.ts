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
  const { from, rpc } = memorySupabase({}).client;
  const ANSWERS = ["quiz_run_responses", "catalog_practice_sessions"];
  // a failed read answers with an error, as the database's client does; it never throws
  const failed: object = new Proxy(
    {},
    {
      get: (_, name) =>
        name === "then"
          ? (done: (answer: unknown) => unknown) =>
              Promise.resolve({ data: null, error: { message: "a page failed" } }).then(done)
          : () => failed,
    }
  );
  const failing = (table: string) => (ANSWERS.includes(table) ? failed : from(table));
  return { createAdminClient: () => ({ from: failing, rpc }) };
});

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
