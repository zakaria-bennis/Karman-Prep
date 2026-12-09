import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A finished exam whose saved result is missing a section must not take the student's (or the
 * parent's) page down: before, load.ts read result.reading.score and threw, and the parent page
 * answered 500. Now that sitting reads as not yet scored and Sentry hears of it once. Invented ids.
 */
const told = vi.hoisted(() => ({ messages: [] as string[] }));
vi.mock("@sentry/nextjs", () => ({
  captureMessage: (m: string) => told.messages.push(m),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
const { STUDENT, section } = vi.hoisted(() => ({
  STUDENT: "user_invented_student",
  section: (score: number) => ({ score, right: 30, scored: 50 }),
}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase({
    exam_sittings: [
      {
        student_id: STUDENT,
        form: 1,
        completed_at: "2026-11-20T15:00:00Z",
        result: { total: 1150, reading: section(570), math: section(580) },
      },
      {
        student_id: STUDENT,
        form: 99,
        completed_at: "2026-11-27T15:00:00Z",
        // a placement total with no sections saved beside it
        result: { total: 1205.5 },
      },
    ],
  }).client;
  return { createAdminClient: () => db };
});

import { forgetTold } from "@/lib/exams/scored-result";
import { studentPlan } from "@/lib/student/plan-gate";
import { loadPortalData } from "./load";

const load = () =>
  loadPortalData({
    clerkId: STUDENT,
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

describe("a finished exam with a section missing", () => {
  beforeEach(() => {
    told.messages.length = 0;
    forgetTold();
  });

  it("opens the page, counts only the scored exam, and tells Sentry once", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const data = await load();
    expect(data.student.exams.map((e) => e.score)).toEqual([1150]);
    await load();
    expect(told.messages).toEqual(["exam result missing a section"]);
  });
});
