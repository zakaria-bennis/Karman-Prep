// A student's page names their class only for the tutor who leads it: someone else's could not be opened from
// there, so Assign never did. Invented rows only.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import type { TutorCaller } from "./access";

const m = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db.client }));
vi.mock("./findings-server", () => ({ loadFindings: async () => null }));

import { loadStudentView } from "./student";

const caller = (userId: string, role: TutorCaller["role"] = "tutor"): TutorCaller => ({
  clerkId: `c_${userId}`,
  userId,
  role,
  kind: role === "affiliate_tutor" ? "affiliate" : "staff",
  first: "Tutor",
  name: "Tutor",
  email: null,
  readOnly: false,
  zone: "America/Chicago",
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.db = memorySupabase({
    users: [{ id: "kid", clerk_id: "c_kid", role: "student", first_name: "Kid" }],
    cohorts: [{ id: "class-1", name: "Tuesday", tutor_user_id: "leads", archived_at: null }],
    cohort_members: [{ cohort_id: "class-1", user_id: "kid", left_at: null }],
  });
});

it.each([
  ["the tutor who leads it", caller("leads"), "class-1"],
  ["their Private tutor", caller("other"), null],
  ["an outside tutor", caller("other", "affiliate_tutor"), null],
  ["an admin", caller("boss", "admin"), "class-1"],
])("%s", async (_, who, cohortId) => {
  expect((await loadStudentView(who, "c_kid"))?.cohortId).toBe(cohortId);
});

it("gives no SAT date once the saved one has passed, also when the list of their dates can't be read", async () => {
  m.db = memorySupabase(
    {
      users: [{ id: "kid", clerk_id: "c_kid", role: "student", sat_test_date: "2026-11-07" }],
    },
    { fails: (table) => table === "student_test_dates" }
  );
  const on = async (day: string) =>
    (await loadStudentView(caller("other"), "c_kid", Date.parse(`${day}T18:00:00Z`)))?.sat.chosen;
  expect(await on("2026-11-06")).toEqual(["2026-11-07"]);
  expect(await on("2026-11-08")).toEqual([]);
});
