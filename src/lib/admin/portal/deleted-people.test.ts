// Someone who was deleted: never offered as a tutor or a host, and named as deleted where a record of theirs stays.
// And what deleting an outside tutor ends, counted.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
import { tutorsList } from "./classes";
import { fullName } from "./db";
import { endsForStudents } from "./outside-tutor";
import { tutorChoices } from "./people";
import { hostsList } from "./workshops";

const GONE = "deleted-2@deleted.invalid";
const tutor = (id: string, first_name: string | null, email: string) => ({
  id,
  clerk_id: `c${id}`,
  first_name,
  last_name: null,
  email,
  role: "tutor",
  cal_connected_at: null,
  cal_event_type_id: null,
});
const NOW = new Date("2026-12-31T06:00:00Z");
const tables = () => ({
  users: [tutor("1", "Theo", "theo@example.com"), tutor("2", null, GONE)],
  school_members: [],
  tutor_assignments: [],
  tutor_affiliates: [{ id: "a1", tutor_user_id: "1" }],
  tutor_affiliate_redemptions: [
    { id: "r1", affiliate_id: "a1", removed_at: null },
    { id: "r2", affiliate_id: "a1", removed_at: null },
    { id: "r3", affiliate_id: "a1", removed_at: "2026-12-01T00:00:00Z" },
    { id: "r4", affiliate_id: "a2", removed_at: null },
  ],
  tutor_own_sessions: [
    { id: "s1", tutor_user_id: "1", starts_at: "2027-01-02T00:00:00Z" },
    { id: "s2", tutor_user_id: "1", starts_at: "2026-12-02T00:00:00Z" },
  ],
});
beforeEach(() => void (m.client = memorySupabase(tables()).client));

it("offers no deleted tutor for a student, a class or a workshop", async () => {
  for (const list of [tutorsList, tutorChoices, hostsList])
    expect(
      (await list()).map((t) => t.id),
      list.name
    ).toEqual(["1"]);
});

it("names one who is gone as deleted, never by the address left behind", () => {
  expect(fullName({ first_name: null, last_name: null, email: GONE })).toBe("Deleted person");
  expect(fullName({ first_name: null, last_name: null, email: "a@example.com" })).toBe(
    "a@example.com"
  );
});

it("counts an outside tutor's students on the code now and sessions still to come", async () => {
  expect(await endsForStudents("1", NOW)).toEqual({ students: 2, sessions: 1 });
  expect(await endsForStudents("2", NOW)).toEqual({ students: 0, sessions: 0 });
  m.client = memorySupabase(tables(), { fails: (t) => t === "tutor_affiliates" }).client;
  expect(await endsForStudents("1", NOW)).toBeNull();
});
