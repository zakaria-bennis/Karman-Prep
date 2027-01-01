// A tutor's students are read for that tutor alone: one read stops at 1,000 rows, so everyone else's classes
// once pushed theirs out. Invented rows only.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db.client }));

import { fetchTutorScope } from "./tutor";

it("finds a class behind a thousand members of other tutors' classes", async () => {
  const others = Array.from({ length: 1000 }, (_, i) => `o${i}`);
  m.db = memorySupabase({
    users: [...others, "t", "kid"].map((id) => ({ id, clerk_id: `c_${id}`, role: "student" })),
    cohorts: [
      { id: "theirs", tutor_user_id: "x", archived_at: null },
      { id: "mine", tutor_user_id: "t", archived_at: null },
    ],
    cohort_members: [
      ...others.map((user_id) => ({ cohort_id: "theirs", user_id, left_at: null })),
      { cohort_id: "mine", user_id: "kid", left_at: null },
    ],
    cohort_homework: [],
    tutor_assignments: [],
  });
  const scope = await fetchTutorScope("c_t");
  expect(scope.studentClerkIds).toEqual(["c_kid"]);
  expect(scope.cohorts).toMatchObject([{ id: "mine", member_count: 1 }]);
});
