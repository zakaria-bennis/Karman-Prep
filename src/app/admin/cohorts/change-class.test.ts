// Changing and closing a class: what is refused, and that the days follow a new tutor. Invented people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  changed: vi.fn(),
  closed: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ userId: "boss" }),
}));
vi.mock("@/lib/admin/portal/db", async (real) => ({
  ...(await real<typeof import("@/lib/admin/portal/db")>()),
  adb: () => t.db.client,
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => t.db.client }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/admin/portal/act-log", () => ({ logAbout: vi.fn() }));
vi.mock("@/lib/admin/portal/pay-owed", () => ({ owesPay: async () => false }));
vi.mock("@/lib/mail/welcome-team", () => ({ welcomeTeam: vi.fn() }));
vi.mock("@/lib/admin/portal/activity", () => ({ logAdmin: vi.fn() }));
vi.mock("@/lib/classes/tell-tutor", () => ({
  tellTutorChanged: t.changed,
  tellTutorClosed: t.closed,
  tellTutorGiven: vi.fn(),
}));

import { setRole, takeOutOfClass, takeTutorAway } from "../people/actions";
import { bringBack, closeClass, saveClass } from "./class-actions";

const CLASS = "7b0f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b";
const THEO = "7b0f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5c";
const NINA = "7b0f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5d";
const day = (id: string, tutor_id: string, on: string, cohort_id: string | null) => ({
  id,
  cohort_id,
  tutor_id,
  scheduled_start: `${on}T23:00:00.000Z`,
  scheduled_end: `${on}T23:59:00.000Z`,
  status: "scheduled",
});
const form = {
  cohortId: CLASS,
  name: "Cohort 1200 to 1400",
  tutorId: THEO,
  satDate: "2027-05-01",
  seats: 6,
};
let tables: Record<string, Record<string, unknown>[]>;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-03-02T18:00:00Z"), toFake: ["Date"] });
  vi.clearAllMocks();
  tables = {
    cohorts: [
      {
        id: CLASS,
        name: "Cohort",
        status: "forming",
        sat_date: "2027-05-01",
        tutor_user_id: THEO,
        max_size: 6,
        ended_at: null,
        archived_at: null,
      },
    ],
    cohort_members: [{ cohort_id: CLASS, user_id: "maya", left_at: null }],
    sat_dates: [{ test_date: "2027-05-01" }, { test_date: "2027-03-06" }],
    sessions: [
      day("past", THEO, "2027-03-01", CLASS),
      day("next", THEO, "2027-03-08", CLASS),
      day("other", NINA, "2027-03-09", null),
    ],
    bookings: [],
  };
  t.db = memorySupabase(tables as never) as never;
});

describe("changing a class", () => {
  it("changes only what is sent, so a name saved here keeps the seats another window saved", async () => {
    tables.cohorts[0].max_size = 9;
    expect(await saveClass({ cohortId: CLASS, name: "Tuesday" })).toMatchObject({ ok: true });
    expect(tables.cohorts[0]).toMatchObject({
      name: "Tuesday",
      max_size: 9,
      tutor_user_id: THEO,
      sat_date: "2027-05-01",
    });
  });

  it("gives the new tutor the days still to come, never one that was held", async () => {
    tables.users = [{ id: THEO, role: "tutor", first_name: "Theo", clerk_id: "user_theo" }];
    expect(await saveClass({ ...form, tutorId: NINA })).toMatchObject({ ok: true });
    expect(tables.sessions.map((s) => s.tutor_id)).toEqual([THEO, NINA, NINA]);
    expect(t.changed).toHaveBeenCalledWith(CLASS, THEO, true);
  });

  it("says, and tells, only the new tutor when the one it leaves is no longer a tutor", async () => {
    tables.users = [{ id: THEO, role: "student", first_name: "Theo", clerk_id: "user_theo" }];
    expect(await saveClass({ ...form, tutorId: NINA })).toMatchObject({
      message: "Saved. The class and its new tutor are being emailed.",
    });
    expect(t.changed).toHaveBeenCalledWith(CLASS, THEO, false);
  });

  it("is refused when the new tutor teaches then", async () => {
    tables.sessions[2].scheduled_start = "2027-03-08T23:30:00.000Z";
    tables.sessions[2].scheduled_end = "2027-03-09T00:30:00.000Z";
    expect(await saveClass({ ...form, tutorId: NINA })).toMatchObject({ ok: false });
    expect(tables.cohorts[0].tutor_user_id).toBe(THEO);
    expect(t.changed).not.toHaveBeenCalled();
  });

  it("is refused for an SAT before a class day still to come, and one that is not official", async () => {
    expect(await saveClass({ ...form, satDate: "2027-03-06" })).toMatchObject({ ok: false });
    expect(await saveClass({ ...form, satDate: "2027-05-08" })).toEqual({
      ok: false,
      error: "That is not an official SAT date.",
    });
  });
});

describe("closing a class", () => {
  it("is refused while a student is in it", async () => {
    expect(await closeClass({ cohortId: CLASS })).toEqual({
      ok: false,
      error: "Place its students in another class first.",
    });
    expect(tables.cohorts[0].archived_at).toBeNull();
  });

  it("takes its coming days off and tells the tutor", async () => {
    tables.cohort_members[0].left_at = "2027-03-01T00:00:00Z";
    expect(await closeClass({ cohortId: CLASS })).toMatchObject({ ok: true });
    expect(tables.cohorts[0].archived_at).not.toBeNull();
    expect(tables.sessions.map((s) => s.status)).toEqual(["scheduled", "cancelled", "scheduled"]);
    expect(t.closed).toHaveBeenCalledWith(CLASS);
  });
});

describe("a tutor who stops being one", () => {
  const MAYA = "7b0f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5e";
  const person = (id: string, first_name: string, last_name: string, role: string) => ({
    id,
    first_name,
    last_name,
    role,
    email: null,
  });
  beforeEach(() => {
    Object.assign(tables, {
      users: [person(THEO, "Theo", "Park", "tutor"), person(MAYA, "Maya", "Reed", "student")],
      tutor_assignments: [],
      parent_student_links: [],
      school_members: [],
      tutor_applications: [],
      live_events: [],
      school_seats: [],
      school_classes: [],
      schools: [],
    });
  });
  const change = () => setRole({ userId: THEO, role: "student" });

  it("is held back by a class still open and by a student, both by name, with what to do", async () => {
    tables.tutor_assignments = [{ tutor_user_id: THEO, student_user_id: MAYA, ended_at: null }];
    expect(await change()).toEqual({
      ok: false,
      error:
        "They still teach Cohort. In Classes, open each and press Change: give it to another tutor, or close it. They are still the tutor of Maya Reed. Give each another tutor on their own page.",
    });
    expect(tables.users[0].role).toBe("tutor");
  });

  it("is held back by a workshop that is coming, and not by one called off or over", async () => {
    tables.cohorts[0].archived_at = "2027-03-01T00:00:00Z";
    const at = (starts: string, over: object = {}) => ({
      kind: "workshop",
      host_user_id: THEO,
      starts_at: starts,
      ends_at: starts,
      cancelled_at: null,
      ...over,
    });
    tables.live_events = [
      at("2020-01-05T23:30:00Z"),
      at("2099-01-04T23:30:00Z", { cancelled_at: "2027-01-01T00:00:00Z" }),
      at("2099-01-05T23:30:00Z"),
    ];
    expect(await change()).toEqual({
      ok: false,
      error:
        "They still teach the workshop of Mon, Jan 5, 2099, 5:30 PM. In Workshops, pick someone else to teach, or call it off.",
    });
    expect(tables.users[0].role).toBe("tutor");
    tables.live_events.pop();
    expect(await change()).toMatchObject({ ok: true });
  });

  it("keeps a student of a school's class a student, and names the class and the school", async () => {
    tables.school_seats = [
      { student_user_id: MAYA, class_id: "k1", school_id: "s1", removed_at: null },
    ];
    tables.school_classes = [{ id: "k1", name: "Period 1", school_id: "s1", archived_at: null }];
    tables.schools = [{ id: "s1", name: "Lakeside High", closed_at: null }];
    const grow = () => setRole({ userId: MAYA, role: "tutor" });
    expect(await grow()).toEqual({
      ok: false,
      error:
        "They are still a student in Period 1 at Lakeside High. Ask the school to take them out first.",
    });
    expect(tables.users[1].role).toBe("student");
    // a school that is closed holds nobody
    tables.schools[0].closed_at = "2027-01-01T00:00:00Z";
    expect(await grow()).toMatchObject({ ok: true });
  });

  it("says when a new tutor is on a school's staff, for no list of our tutors has them", async () => {
    tables.schools = [{ id: "s1", name: "Lakeside High", closed_at: null }];
    tables.school_members = [{ user_id: MAYA, school_id: "s1", role: "admin" }];
    expect(await setRole({ userId: MAYA, role: "tutor" })).toEqual({
      ok: true,
      message:
        "Role changed. Maya Reed is a Karman tutor now. They are still on the staff of Lakeside High, so they cannot be given Karman classes or students.",
    });
  });

  it("does not say a student was taken out of a class they are no longer in", async () => {
    tables.cohort_members[0].user_id = MAYA;
    const out = () => takeOutOfClass({ userId: MAYA, cohortId: CLASS });
    expect(await out()).toMatchObject({ ok: true });
    expect(await out()).toEqual({
      ok: false,
      error: "They are not in Cohort any more. Reload to see where they are.",
    });
  });

  it("is not held back by a closed class, which says so when it is brought back", async () => {
    tables.cohorts[0].archived_at = "2027-03-01T00:00:00Z";
    expect(await bringBack({ cohortId: CLASS })).toEqual({
      ok: true,
      message: "Back in the list.",
    });
    tables.cohorts[0].archived_at = "2027-03-01T00:00:00Z";
    expect(await change()).toMatchObject({ ok: true });
    expect(tables.users[0].role).toBe("student");
    expect(await bringBack({ cohortId: CLASS })).toEqual({
      ok: true,
      message:
        "Back in the list. Theo Park is no longer a tutor. Open the class, press Change, and pick another one.",
    });
    expect(tables.cohorts[0].archived_at).toBeNull();
  });

  it("keeps a student a student while they sit in a class or have a tutor, and says how to get on", async () => {
    tables.cohort_members[0].user_id = MAYA;
    tables.tutor_assignments = [{ tutor_user_id: THEO, student_user_id: MAYA, ended_at: null }];
    const grow = () => setRole({ userId: MAYA, role: "parent" });
    expect(await grow()).toEqual({
      ok: false,
      error:
        "They are still a student in Cohort. Take them out under Work, Class. Theo Park is still their tutor. Remove the tutor under Work, Class.",
    });
    expect(tables.users[1].role).toBe("student");
    expect(await takeTutorAway({ userId: MAYA, tutorId: THEO })).toMatchObject({ ok: true });
    expect(await grow()).toMatchObject({ ok: false });
    // a class whose SAT has passed holds nobody
    tables.cohorts[0].sat_date = "2027-03-01";
    expect(await grow()).toMatchObject({ ok: true });
    expect(tables.users[1].role).toBe("parent");
  });
});
