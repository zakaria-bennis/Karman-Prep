// Nobody teaches two things at one time: a workshop, a class and a private session all count, both ways round.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ userId: "boss" }),
}));
vi.mock("@/lib/admin/portal/db", async (real) => ({
  ...(await real<typeof import("@/lib/admin/portal/db")>()),
  adb: () => t.db.client,
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => t.db.client }));
vi.mock("@/lib/admin/portal/activity", () => ({ logAdmin: vi.fn() }));
vi.mock("@/lib/classes/tell", () => ({ tellClassDay: vi.fn() }));
vi.mock("@/lib/workshops/called-off", () => ({ tellCalledOff: vi.fn() }));

import { addClassDays } from "../cohorts/day-actions";
import { addWorkshop, callOffWorkshop, saveWorkshop } from "./actions";

const CLASS = "7b0f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b";
const GRACE = "7b0f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5c";
const DREW = "7b0f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5d";
const SHOP = "7b0f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5e";
const at = (time: string) => `2027-03-09T${time}:00.000Z`;
const NO = { ok: false, error: "The tutor already teaches then: Tue, Mar 9, 6:30 PM." };
let tables: Record<string, Record<string, unknown>[]>;

// Tuesday March 9, 6:30 PM Central is half past midnight, March 10, in UTC
const START = "2027-03-10T00:30:00.000Z";
const END = "2027-03-10T01:30:00.000Z";
const work = { tutor_id: GRACE, scheduled_start: START, scheduled_end: END, status: "scheduled" };

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-03-02T18:00:00Z"), toFake: ["Date"] });
  const person = (id: string) => ({ id, first_name: id, last_name: "", role: "tutor", email: id });
  tables = {
    users: [person(GRACE), person(DREW)],
    school_members: [],
    cohorts: [
      {
        id: CLASS,
        name: "Cohort",
        status: "forming",
        sat_date: "2027-05-01",
        tutor_user_id: GRACE,
      },
    ],
    sessions: [],
    bookings: [],
    live_events: [],
  };
  tables.cohorts[0].ended_at = tables.cohorts[0].archived_at = null;
  t.db = memorySupabase(tables as never) as never;
});

const shop = { title: "Commas", day: "2027-03-09", time: "18:30", minutes: 60, joinUrl: "" };
const held = (over: object) => ({
  id: SHOP,
  kind: "workshop",
  title: "Commas",
  host_user_id: GRACE,
  starts_at: START,
  ends_at: END,
  cancelled_at: null,
  ...over,
});

describe("a tutor is in one place at a time", () => {
  it("has no workshop on top of their class or private session", async () => {
    for (const table of ["sessions", "bookings"]) {
      tables[table].push({ id: "1", ...work });
      expect(await addWorkshop({ ...shop, hostId: GRACE })).toEqual(NO);
      tables[table][0].status = "cancelled";
    }
    expect(await addWorkshop({ ...shop, hostId: GRACE })).toMatchObject({ ok: true });
  });

  it("is not given one, and gets none put back, on top of their class", async () => {
    tables.sessions.push({ id: "1", ...work });
    tables.live_events.push(held({ host_user_id: DREW }));
    expect(await saveWorkshop({ which: { id: SHOP }, hostId: GRACE })).toEqual(NO);
    tables.live_events[0] = held({ cancelled_at: at("12:00") });
    expect(await callOffWorkshop({ which: { id: SHOP }, off: false })).toEqual(NO);
    expect(tables.live_events[0].cancelled_at).not.toBeNull();
  });

  it("has no class day on top of a workshop, unless it is called off", async () => {
    tables.live_events.push(held({}));
    const days = {
      cohortId: CLASS,
      first: "2027-03-09",
      weekdays: [2],
      time: "18:30",
      minutes: 60,
      count: 1,
    };
    expect(await addClassDays(days)).toEqual(NO);
    tables.live_events[0].cancelled_at = at("12:00");
    expect(await addClassDays(days)).toMatchObject({ ok: true });
  });
});
