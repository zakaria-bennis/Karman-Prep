// A tutor with no name on file is "your tutor" to the student. Made-up people.
import { expect, it, vi } from "vitest";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.client }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { studentContextFor } from "@/lib/student/context";
import { loadCalendar } from "./load";

it("names a tutor with no name on file your tutor", async () => {
  const now = Date.now();
  const tables = memoryStudent({ nowMs: now, plan: "private-10" });
  const me = tables.users.find((u) => u.clerk_id === MADE_UP.clerkId)!;
  const at = (h: number) => new Date(now + h * 3_600_000).toISOString();
  tables.users.push({
    ...{ id: "t-1", clerk_id: "c-t-1", role: "tutor", first_name: null, last_name: null },
    email: "tutor.account@example.invalid",
  });
  tables.tutor_assignments = [{ student_user_id: me.id, tutor_user_id: "t-1", ended_at: null }];
  tables.bookings = [
    {
      ...{ id: "b-1", tutor_id: "t-1", student_id: me.id, plan_tier: "private" },
      ...{ status: "scheduled", scheduled_start: at(48), scheduled_end: at(49) },
      reschedule_count: 0,
    },
  ];
  state.client = memorySupabase(tables).client;
  const data = await loadCalendar((await studentContextFor(MADE_UP.clerkId))!, now);
  expect(data.tutor?.name).toBe("your tutor");
  expect(data.booked[0]).toMatchObject({ tutorName: null, moveWith: { name: "your tutor" } });
});
