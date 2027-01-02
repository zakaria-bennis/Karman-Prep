// The tutor's Sunday list names a day and no date, so it must never reach the Monday after next. Made-up people.
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { memorySupabase } from "@/test/memory-supabase";
import type { Run } from "./kit";
import { weekAhead } from "./tutor";

// Sunday, January 3, 6 pm Central
const now = new Date("2027-01-04T00:00:00Z");
const person = (id: string, first_name: string) => ({
  id,
  clerk_id: `c_${id}`,
  first_name,
  last_name: null,
  email: `${id}@example.com`,
  time_zone: "America/Chicago",
});
const booking = (id: string, student_id: string, scheduled_start: string) => ({
  id,
  tutor_id: "t1",
  student_id,
  cohort_id: null,
  status: "scheduled",
  scheduled_start,
  scheduled_end: new Date(Date.parse(scheduled_start) + 3_600_000).toISOString(),
});
const words = async (bookings: object[]) => {
  const { client } = memorySupabase({
    bookings: bookings as Record<string, unknown>[],
    sessions: [],
    users: [person("t1", "Jordan"), person("s1", "Ana"), person("s2", "Ben"), person("s3", "Cy")],
  });
  return weekAhead({ db: client, now, since: "" } as unknown as Run);
};

it("lists the sessions up to next Sunday, and not the Monday after", async () => {
  const [email] = await words([
    booking("b1", "s1", "2027-01-04T22:00:00Z"),
    booking("b2", "s2", "2027-01-11T01:00:00Z"), // next Sunday, 7 pm Central
    booking("b3", "s3", "2027-01-11T22:00:00Z"), // the Monday after
  ]);
  const said = JSON.stringify(email);
  expect(said).toContain("Ana");
  expect(said).toContain("Ben");
  expect(said).not.toContain("Cy");
});

it("writes nothing when the only session is past it", async () => {
  expect(await words([booking("b3", "s3", "2027-01-11T22:00:00Z")])).toEqual([]);
});
