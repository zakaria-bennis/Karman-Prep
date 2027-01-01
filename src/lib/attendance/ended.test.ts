// A session its tutor ended before its time is over on every page from then, for the tutor, the student and the
// parents, until they come back in. Its hour stays as it was booked. Made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ db: null as unknown, caller: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db }));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: async () => h.caller,
  tutorWriter: async () => h.caller,
  leadsClass: async () => false,
  ownsBooking: async (_: unknown, id: string) => {
    const b = row(id);
    return b && b.tutor_id === "t1"
      ? { studentId: "s1", start: b.scheduled_start, end: b.scheduled_end, status: b.status }
      : null;
  },
}));
vi.mock("@/lib/tutor-portal/status-server", () => ({}));
vi.mock("@/lib/tutor-portal/start", () => ({ startLink: async () => "https://zoom.us/j/1" }));

import { actionEndSession } from "@/app/tutor/_portal/ended-actions";
import { actionStartLink, actionStatusList } from "@/app/tutor/_portal/status-actions";
import { loadStudentBookings } from "@/lib/bookings/state";
import { joinOpen } from "@/lib/parent/join-window";
import { closedForGood } from "./closed";
import { withAttendance } from "./read";

const MIN = 60_000;
const NOW = Date.parse("2027-01-05T22:05:00Z");
const at = (min: number) => new Date(NOW + min * MIN).toISOString();
const ID = (n: number) => `11111111-1111-4111-8111-11111111111${n}`;
type B = ReturnType<typeof booking>;
const booking = (n: number, from: number, more: object = {}) => ({
  ...{ id: ID(n), tutor_id: "t1", student_id: "s1", plan_tier: "private", status: "scheduled" },
  ...{ scheduled_start: at(from), scheduled_end: at(from + 60), cohort_id: null },
  ...{ recap_email_sent: false, recap_sent_at: null, zoom_join_url: null, reschedule_count: 0 },
  ...{ credit_forfeited: false, created_at: at(-9999), work_on: null, note: null },
  ...{ status_pending: null, ...more },
});
let tables: Record<string, Record<string, unknown>[]>;
const row = (id: string) => tables.bookings.find((b) => b.id === id) as B | undefined;
const database = (bookings: B[]) => {
  tables = {
    ...{ bookings, session_ends: [], session_visits: [], session_attendance: [] },
    ...{ plan_grants: [], private_hour_purchases: [], booking_changes: [], tutor_settings: [] },
    ...{ users: [{ id: "s1", clerk_id: "c1", first_name: "Ana", last_name: "Test" }] },
  };
  h.db = memorySupabase(tables).client;
};
const seen = async () => (await withAttendance(h.db as never, [row(ID(1))!], Date.now()))[0];
const schedule = () =>
  loadStudentBookings(
    h.db as never,
    { studentUuid: "s1", clerkId: "c1", pack: "private-10" },
    Date.now()
  );

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  h.caller = { clerkId: "t", userId: "t1", role: "tutor", kind: "staff", readOnly: false };
  database([booking(1, -5)]);
});

describe("a session the tutor ended", () => {
  it("is over from then for the parents and the tutor, and Join is gone", async () => {
    expect(joinOpen(at(-5), (await seen()).scheduled_end, new Date(NOW + MIN))).toBe(true);
    expect(await actionEndSession({ bookingId: ID(1) })).toEqual({ ok: true, value: undefined });
    vi.setSystemTime(NOW + MIN);
    const s = await seen();
    expect(Date.parse(s.scheduled_end)).toBe(NOW);
    expect(joinOpen(at(-5), s.scheduled_end, new Date())).toBe(false);
    // and its status is one to write
    const list = await actionStatusList();
    expect(list.ok && list.value.review.map((r) => r.id)).toEqual([ID(1)]);
  });

  it("is behind on the student's Schedule, and its hour counts as it was booked", async () => {
    expect((await schedule()).sessions[0]).toMatchObject({ state: "booked", minutes: 60 });
    const before = (await schedule()).hours;
    await actionEndSession({ bookingId: ID(1) });
    vi.setSystemTime(NOW + MIN);
    expect((await schedule()).sessions[0]).toMatchObject({ state: "done", minutes: 60 });
    expect((await schedule()).hours.left).toBe(before.left);
  });

  it("keeps its first end when it is ended again, until the tutor comes back in", async () => {
    const end = async () => (await seen()).scheduled_end;
    await actionEndSession({ bookingId: ID(1) });
    vi.setSystemTime(NOW + 20 * MIN);
    expect((await actionEndSession({ bookingId: ID(1) })).ok).toBe(true);
    expect(Date.parse(await end())).toBe(NOW);
    await actionStartLink({ bookingId: ID(1) });
    vi.setSystemTime(NOW + 30 * MIN);
    await actionEndSession({ bookingId: ID(1) });
    expect(Date.parse(await end())).toBe(NOW + 30 * MIN);
  });

  it("stands again for everyone once the tutor comes back in", async () => {
    await actionEndSession({ bookingId: ID(1) });
    vi.setSystemTime(NOW + MIN);
    expect(await closedForGood(h.db as never, { booking: ID(1) })).toBe(true);
    expect((await actionStartLink({ bookingId: ID(1) })).ok).toBe(true);
    expect((await seen()).scheduled_end).toBe(at(55));
    expect(await closedForGood(h.db as never, { booking: ID(1) })).toBe(false);
  });

  it("is not over again once moved to another time", async () => {
    await actionEndSession({ bookingId: ID(1) });
    Object.assign(row(ID(1))!, { scheduled_start: at(1440), scheduled_end: at(1500) });
    vi.setSystemTime(NOW + 1445 * MIN);
    expect((await seen()).scheduled_end).toBe(at(1500));
    expect(await closedForGood(h.db as never, { booking: ID(1) })).toBe(false);
    // and the end from before gives way to its own
    await actionEndSession({ bookingId: ID(1) });
    vi.setSystemTime(NOW + 1446 * MIN);
    expect(Date.parse((await seen()).scheduled_end)).toBe(NOW + 1445 * MIN);
  });

  it("is never one that has not begun, or another tutor's", async () => {
    database([booking(1, 7 * 1440), booking(2, -5, { tutor_id: "t2" }), booking(3, 9)]);
    expect((await actionEndSession({ bookingId: ID(1) })).ok).toBe(false);
    expect((await actionEndSession({ bookingId: ID(2) })).ok).toBe(false);
    expect(tables.session_ends).toEqual([]);
    // some minutes early is begun
    expect((await actionEndSession({ bookingId: ID(3) })).ok).toBe(true);
  });
});

it("reads every session by its planned time while the ends can't be read", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  h.db = memorySupabase(tables, { fails: (t) => t === "session_ends" }).client;
  expect((await seen()).scheduled_end).toBe(at(55));
  log.mockRestore();
});
