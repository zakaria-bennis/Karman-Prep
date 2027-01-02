import { beforeEach, expect, it, vi } from "vitest";

/** A school's teachers have the role "tutor" as ours do. They are never offered for a class, a workshop or a private
 *  student, and neither is somebody whose account was deleted. Invented people. */
const m = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  down: null as string | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return {
    createAdminClient: () =>
      memorySupabase(m.tables, { fails: (table) => table === m.down }).client,
  };
});
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));

import { tutorsList } from "./classes";
import { tutorChoices } from "./people";
import { loadPrivate } from "./private";
import { hostsList } from "./workshops";

const LISTS = [
  ["a class", tutorsList],
  ["a private student", tutorChoices],
  ["a workshop", hostsList],
  ["the Private page", async () => (await loadPrivate()).tutors],
] as const;

beforeEach(() => {
  const person = (id: string, first_name: string, role = "tutor", email = `${id}@example.com`) => ({
    id,
    clerk_id: `c_${id}`,
    first_name,
    last_name: "Reyes",
    role,
    email,
    erased_at: null,
    cal_connected_at: null,
    cal_event_type_id: null,
  });
  m.down = null;
  m.tables = {
    users: [
      person("t", "Theo"),
      person("a", "Ana"),
      person("s", "Sam"),
      person("g", "Gone", "tutor", "deleted-g@deleted.invalid"),
    ],
    school_members: [{ school_id: "x", user_id: "s", role: "teacher" }],
    plan_grants: [],
    private_hour_purchases: [],
    tutor_assignments: [],
    bookings: [],
  };
});

it.each(LISTS)("offers our own tutors for %s, by name", async (_, list) => {
  expect((await list()).map((t) => t.name)).toEqual(["Ana Reyes", "Theo Reyes"]);
});

it.each(LISTS)("never shows a list for %s it could not check", async (_, list) => {
  m.down = "school_members";
  await expect(list()).rejects.toThrow();
});
