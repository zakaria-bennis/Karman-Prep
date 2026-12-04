import { describe, expect, it, vi } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";

/**
 * Data audit review, 2026-12-04: the student's Library and Progress read a skill's saved level (the
 * one the skill set and Daily 10 rules wrote) before the level rebuilt from answers, as the quiz does.
 * No answers here, so without the saved level the skill would read Not started. Invented ids.
 */
const ME = "user_invented_student";
const SKILL = SKILLS72[0];
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const { SKILLS72: all } = await import("@/lib/skills/ids72");
  const db = memorySupabase({
    student_skill72_levels: [
      { student_id: "user_invented_student", skill_id: all[0].id, level: 2, sets: 1 },
      // another student's level stays theirs
      { student_id: "user_invented_other", skill_id: all[1].id, level: 3, sets: 4 },
    ],
  }).client;
  return { createAdminClient: () => db };
});

import { loadPortalData } from "./load";
import { studentPlan } from "@/lib/student/plan-gate";

describe("the student portal's skill levels", () => {
  it("show the level a skill set saved", async () => {
    const data = await loadPortalData({
      clerkId: ME,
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
    expect(data.skills[SKILL.name]?.level).toBe(2);
    expect(data.skills[SKILLS72[1].name]?.level).toBe(0);
  });
});
