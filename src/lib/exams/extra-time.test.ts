// The extra time a student chose in Settings is the extra time their next practice exam starts with.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));

import { studentFacts } from "./store";

const withPrefs = (prefs: object | null) => {
  state.db = memorySupabase({
    users: [{ id: "u1", clerk_id: "c1", time_zone: null, timing_accommodation: "standard" }],
    student_settings: prefs ? [{ user_id: "u1", prefs }] : [],
  });
};

it.each([1, 1.5, 2])("%s", async (extraTime) => {
  withPrefs({ extraTime });
  expect((await studentFacts("c1")).accommodation).toBe(extraTime);
});

it("is standard time for a student who never chose", async () => {
  withPrefs(null);
  expect((await studentFacts("c1")).accommodation).toBe(1);
});
