// One session, one room: what Start opens for the tutor is what the student's and the parents' pages join, through the
// pages' own readers. Booked, moved, with a tutor's own link, and when Zoom or the calendar answers badly. Made-up people.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  make: vi.fn(),
  patch: vi.fn(),
  book: vi.fn(),
  move: vi.fn(),
  register: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db.client }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: MADE_UP.clerkId }),
  currentUser: async () => ({
    firstName: "Maya",
    lastName: "Lane",
    primaryEmailAddress: { emailAddress: "maya@example.com" },
    emailAddresses: [{ emailAddress: "maya@example.com" }],
  }),
}));
vi.mock("@/lib/auth/account-email", () => ({ accountEmail: () => "maya@example.com" }));
vi.mock("@/lib/bookings/emails", () => ({ emailBooked: vi.fn(), emailMoved: vi.fn() }));
vi.mock("@/lib/bookings/email-or-report", () => ({ emailOrReport: vi.fn() }));
vi.mock("@/lib/supabase/queries/tokens", () => ({ assignTokenToBooking: vi.fn() }));
vi.mock("@/lib/supabase/queries/bookings", async (load) => ({
  ...(await load<object>()),
  getActiveSubscription: async () => ({ planId: "private-10", tier: "private" }),
}));
vi.mock("@/lib/integrations/cal", async (load) => ({
  ...(await load<object>()),
  createBooking: h.book,
  rescheduleBooking: h.move,
}));
vi.mock("@/lib/integrations/zoom", async (load) => ({
  ...(await load<object>()),
  enableMeetingRegistration: async () => undefined,
  registerAttendee: h.register,
}));
vi.mock("./zoom", () => ({ zoomMeeting: h.make, moveZoomMeeting: h.patch }));
vi.mock("./access", async (load) => ({
  ...(await load<object>()),
  tutorCaller: async () => who.caller,
  tutorWriter: async () => who.caller,
}));
vi.mock("@/lib/supabase/queries/tutor", () => ({
  fetchTutorScope: async () => ({
    cohorts: [{ id: "class-1", name: "Tuesday", status: "active" }],
    studentClerkIds: [MADE_UP.clerkId],
    tutorUserId: TUTOR,
  }),
}));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({
  getAffiliateOverview: async () => ({
    students: [{ student: { id: MADE_UP.userId }, link: { redeemedAt: "2026-12-01T10:00:00Z" } }],
    seats: { used: 1, limit: 25 },
    code: "ABC",
    access: "active",
    subscription: null,
  }),
}));
vi.mock("@/lib/tutor-pay/setting", () => ({ payNeedsApproval: async () => false }));
vi.mock("./findings-server", () => ({ classMembersFindings: async () => [] }));
vi.mock("@/lib/plans/class-seat", async (load) => ({
  ...(await load<object>()),
  hasClassSeat: async () => true,
}));

import { actionStartLink } from "@/app/tutor/_portal/status-actions";
import { meetingOf } from "@/app/dashboard/student/_portal/scheduleData";
import { POST as bookRoute } from "@/app/api/bookings/create/route";
import { loadCalendar } from "@/components/student-portal/calendar/load";
import { carryOutMove } from "@/lib/bookings/move";
import { sessionsFor } from "@/lib/parent/server";
import { loadPortalData } from "@/lib/portal/load";
import { loadSchedule } from "@/lib/portal/schedule";
import { studentContextFor } from "@/lib/student/context";
import { loadClassView } from "./class";
import { loadTutorData } from "./load";
import { moveOwnSessions } from "./own-session-move";
import { ownSessionById, ownSessionsOfStudent } from "./own-sessions";
import { personalZoomLinks } from "./zoom-links";

const TUTOR = "00000000-0000-4000-8000-0000000000aa";
const ID = "11111111-1111-4111-8111-111111111111";
const staff = {
  ...{ clerkId: "c_tutor", userId: TUTOR, role: "tutor" as const, kind: "staff" as const },
  ...{ first: "Dana", name: "Dana Reyes", email: null, readOnly: false, zone: "America/Chicago" },
};
/** Who is signed in. */
const who: { caller: unknown } = { caller: staff };
const ADMIN = "00000000-0000-4000-8000-0000000000cc";
const outside = { ...staff, kind: "affiliate" as const, role: "affiliate_tutor" as const };
const MINE = "https://us02web.zoom.us/j/12345678901";
const NEW = "https://us02web.zoom.us/j/55555555555";
const CAL = "https://us02web.zoom.us/j/90000000001?pwd=x";
const HOUR = 3_600_000;
const now = Date.now();
const at = (hours: number) => new Date(now + hours * HOUR).toISOString();

type Row = Record<string, unknown>;
let t: Record<string, Row[]>;
const booking = (o: Row = {}): Row => ({
  ...{ id: ID, tutor_id: TUTOR, student_id: MADE_UP.userId, plan_tier: "private" },
  ...{ status: "scheduled", scheduled_start: at(48), scheduled_end: at(49), duration_minutes: 60 },
  ...{ cohort_id: null, session_id: null, cal_booking_uid: "cal-1", reschedule_count: 0 },
  ...{ zoom_meeting_id: null, zoom_join_url: null, zoom_start_url: null },
  ...{ credit_forfeited: false, recap_email_sent: false, created_at: at(-50) },
  ...o,
});
function world(bookings: Row[], link: string | null = null, fails?: (table: string) => boolean) {
  t = memoryStudent({ nowMs: now, plan: "private-10" });
  t.users.push({
    ...{ id: TUTOR, clerk_id: "c_tutor", role: "tutor", first_name: "Dana", last_name: "Reyes" },
    ...{ email: "dana@example.com", cal_event_type_id: "77" },
  });
  t.tutor_assignments = [{ student_user_id: MADE_UP.userId, tutor_user_id: TUTOR, ended_at: null }];
  t.bookings = bookings;
  t.tutor_settings = link ? [{ tutor_user_id: TUTOR, zoom_link: link }] : [];
  for (const empty of ["session_visits", "session_attendance", "booking_changes"]) t[empty] = [];
  h.db = memorySupabase(t, {
    fails,
    rpc: { move_own_sessions: () => ({ done: "moved" }) },
  });
}
const d = () => h.db.client as never;

const student = async () => {
  const ctx = (await studentContextFor(MADE_UP.clerkId))!;
  const calendar = await loadCalendar(ctx, now);
  const mine = await loadSchedule(d(), ctx, calendar, now);
  const session = mine!.account.sessions.find((s) => s.state === "booked");
  return {
    schedule: (session && meetingOf(session)) ?? null,
    calendar: calendar.booked[0]?.joinUrl ?? null,
  };
};
const parent = async () => {
  const child = {
    ...{ id: MADE_UP.userId, clerkId: MADE_UP.clerkId, firstName: "Maya", name: "Maya Lane" },
  };
  return (await sessionsFor(d(), child, new Date(now))).upcoming;
};
const start = async () => {
  const r = await actionStartLink({ bookingId: t.bookings[0].id as string });
  return r.ok ? r.value : null;
};
/** Everyone's room now: the tutor's from Start, which is pressed first, then the pages as they read after it. */
async function rooms() {
  const tutor = await start();
  const s = await student();
  const today = (await loadTutorData(staff as never, now)).sessions.find(
    (x) => x.kind === "private"
  );
  return [
    tutor,
    today?.joinUrl ?? null,
    s.schedule,
    s.calendar,
    (await parent())[0]?.joinUrl ?? null,
  ];
}
/** The tutor's two, the student's two and, last, the parent's. */
const PAGES = 5;
const all = (link: string | null) => Array(PAGES).fill(link);
/** One meeting, where the student is registered: the family has the student's own way in, the tutor the meeting's. */
const registered = [CAL, CAL, ...Array(PAGES - 2).fill(`${CAL}&tk=maya`)];

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  let n = 0;
  h.make.mockImplementation(async () => {
    n += 1;
    const join = `https://us02web.zoom.us/j/7000000000${n}`;
    return { id: `7000000000${n}`, join, start: join };
  });
  h.book.mockImplementation(async ({ start: s }: { start: string }) => ({
    ...{ uid: "cal-9", eventTypeId: 77, start: s, meetingUrl: CAL },
    end: new Date(Date.parse(s) + HOUR).toISOString(),
  }));
  h.register.mockResolvedValue({ join_url: `${CAL}&tk=maya` });
});

const book = async () => {
  const soon = new Date(now + 72 * HOUR);
  soon.setUTCMinutes(0, 0, 0);
  const res = await bookRoute(
    new NextRequest("http://localhost/api/bookings/create", {
      method: "POST",
      body: JSON.stringify({
        ...{ eventTypeId: 77, tutorClerkId: "c_tutor" },
        ...{ start: soon.toISOString(), timeZone: "America/Chicago" },
      }),
    })
  );
  expect(res.status).toBe(201);
  // what the table fills in by itself
  Object.assign(t.bookings[0], { status: "scheduled", reschedule_count: 0 });
};
const move = (meetingUrl: string | null) => {
  h.move.mockResolvedValue({ uid: "cal-2", start: at(72), end: at(73), meetingUrl });
  return carryOutMove(d(), {
    booking: t.bookings[0] as never,
    ...{ newStart: at(72), by: TUTOR, byKarman: true, late: false, usesPass: false, zone: "UTC" },
  });
};

describe("a session of Karman's", () => {
  it("booked with a meeting", async () => {
    world([], MINE);
    await book();
    expect(await rooms()).toEqual(registered);
  });

  it("booked while Zoom refuses, or with no meeting at all", async () => {
    world([], MINE);
    h.register.mockRejectedValue(new Error("refused"));
    await book();
    expect(await rooms()).toEqual(all(CAL));
    world([], MINE);
    h.book.mockImplementation(async ({ start: s }: { start: string }) => ({
      ...{ uid: "cal-9", eventTypeId: 77, start: s, meetingUrl: undefined },
      end: new Date(Date.parse(s) + HOUR).toISOString(),
    }));
    await book();
    expect(await rooms()).toEqual(all(MINE));
  });

  it("moved: to a new meeting, while Zoom refuses, and to none", async () => {
    world([booking({ zoom_join_url: NEW, zoom_meeting_id: "55555555555" })], MINE);
    await move(CAL);
    expect(await rooms()).toEqual(registered);
    h.register.mockRejectedValue(new Error("refused"));
    await move(CAL);
    expect(await rooms()).toEqual(all(CAL));
    await move(null);
    expect(await rooms()).toEqual(all(MINE));
    expect(h.make).not.toHaveBeenCalled();
  });

  it("not moved when the calendar does not answer", async () => {
    world([booking({ zoom_join_url: NEW })], MINE);
    h.move.mockRejectedValue(new Error("no answer"));
    const c = { newStart: at(72), by: TUTOR, byKarman: true, late: false, usesPass: false };
    expect(
      await carryOutMove(d(), { booking: t.bookings[0] as never, ...c, zone: "UTC" })
    ).toMatchObject({ ok: false });
    expect(await rooms()).toEqual(all(NEW));
  });

  it("with a tutor's own link, no meeting is made, and a changed link is everyone's", async () => {
    world([booking()], MINE);
    expect(await rooms()).toEqual(all(MINE));
    t.tutor_settings[0].zoom_link = NEW;
    expect(await rooms()).toEqual(all(NEW));
    expect(h.make).not.toHaveBeenCalled();
  });

  it("with no link, Start makes one meeting, and everyone is shown it", async () => {
    world([booking()]);
    expect(await rooms()).toEqual(all("https://us02web.zoom.us/j/70000000001"));
    expect(await rooms()).toEqual(all("https://us02web.zoom.us/j/70000000001"));
    expect(h.make).toHaveBeenCalledOnce();
  });

  it("two presses at once make one meeting", async () => {
    world([booking()]);
    const answer = h.make.getMockImplementation()!;
    h.make.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 50));
      return answer();
    });
    const both = await Promise.all([start(), start()]);
    expect(both).toEqual(Array(2).fill("https://us02web.zoom.us/j/70000000001"));
    expect(h.make).toHaveBeenCalledOnce();
  });

  it("opens no room when Zoom refuses or does not answer at Start", async () => {
    world([booking()]);
    h.make.mockResolvedValue(null);
    expect(await rooms()).toEqual(all(null));
    h.make.mockRejectedValue(new Error("no answer"));
    expect(await rooms()).toEqual(all(null));
  });

  it("opens none, and makes none, when the tutor's own link cannot be read", async () => {
    world([booking()], MINE, (table) => table === "tutor_settings");
    expect(await actionStartLink({ bookingId: ID })).toMatchObject({
      ok: false,
      error: expect.stringMatching(/try again/),
    });
    expect(h.make).not.toHaveBeenCalled();
  });
});

describe("a session still booked with the earlier tutor, after a change of tutor", () => {
  const change = (earlier: string | null) => {
    world([booking()], earlier);
    const next = { id: "00000000-0000-4000-8000-0000000000bb", clerk_id: "c_next", role: "tutor" };
    t.users.push({ ...next, first_name: "Noor", last_name: "Hale", email: "noor@example.com" });
    t.tutor_assignments[0].ended_at = at(-1);
    t.tutor_assignments.push({
      ...{ student_user_id: MADE_UP.userId, tutor_user_id: next.id, ended_at: null },
    });
    t.tutor_settings.push({ tutor_user_id: next.id, zoom_link: NEW });
    h.db = memorySupabase(t);
  };
  const made = "https://us02web.zoom.us/j/70000000001";

  it("is in the earlier tutor's room, for that tutor and the student", async () => {
    change(MINE);
    expect(await start()).toBe(MINE);
    expect(await student()).toEqual({ schedule: MINE, calendar: MINE });
    expect(h.make).not.toHaveBeenCalled();
  });

  it("is never in the new tutor's when the earlier one has no link: none, until Start makes one", async () => {
    change(null);
    expect(await student()).toEqual({ schedule: null, calendar: null });
    expect(await start()).toBe(made);
    expect(await student()).toEqual({ schedule: made, calendar: made });
  });

  it("and the parent is shown the same", async () => {
    change(MINE);
    expect((await parent())[0].joinUrl).toBe(MINE);
    change(null);
    expect((await parent())[0].joinUrl).toBeNull();
    await start();
    expect((await parent())[0].joinUrl).toBe(made);
  });
});

describe("started by an admin, for its tutor", () => {
  const admin = { ...staff, userId: ADMIN, clerkId: "c_admin", role: "admin" as const };
  const press = async () => {
    who.caller = admin;
    try {
      return await start();
    } finally {
      who.caller = staff;
    }
  };
  const THEIRS = "https://us02web.zoom.us/j/66666666666";
  const own = () => t.tutor_settings.push({ tutor_user_id: ADMIN, zoom_link: THEIRS });

  it("opens the tutor's room, never the admin's own", async () => {
    world([booking()], MINE);
    own();
    expect(await press()).toBe(MINE);
    expect(await rooms()).toEqual(all(MINE));
  });

  it("with none, makes it with the tutor's Zoom, and keeps the host's link for the tutor", async () => {
    world([booking()]);
    own();
    const join = "https://us02web.zoom.us/j/70000000001";
    h.make.mockResolvedValue({ id: "70000000001", join, start: `${join}?host=1` });
    expect(await press()).toBe(join);
    expect(h.make).toHaveBeenCalledExactlyOnceWith(TUTOR, expect.anything());
    expect(await rooms()).toEqual(all(join));
  });
});

describe("a tutor's own link that cannot be read", () => {
  const read = async (times: number) => {
    let failed = 0;
    world([booking()], MINE, (table) => table === "tutor_settings" && failed++ < times);
    return personalZoomLinks(d(), [TUTOR]);
  };

  it("is asked for once more, and is never taken for none", async () => {
    expect((await read(1)).get(TUTOR)).toBe(MINE);
    await expect(read(2)).rejects.toBeTruthy();
    world([booking()], MINE, (table) => table === "tutor_settings");
    const ctx = (await studentContextFor(MADE_UP.clerkId))!;
    await expect(loadCalendar(ctx, now)).rejects.toBeTruthy();
    await expect(loadTutorData(staff as never, now)).rejects.toBeTruthy();
  });

  it("leaves the student's Schedule told as not loaded, never a session with no link", async () => {
    let down = false;
    world([booking()], MINE, (table) => down && table === "tutor_settings");
    const ctx = (await studentContextFor(MADE_UP.clerkId))!;
    const calendar = await loadCalendar(ctx, now);
    down = true;
    // the Schedule's own read, and then the whole page's, whose calendar needs the link too
    await expect(loadSchedule(d(), ctx, calendar, now)).rejects.toBeTruthy();
    const page = await loadPortalData(ctx, undefined, { sittings: "none" });
    expect(page.schedule).toBeNull();
    expect(page.unread).toContain("schedule");
  });
});

describe("a class", () => {
  it.each([
    [NEW, NEW],
    [null, MINE],
  ])("with its own meeting %s", async (own, room) => {
    world([], MINE);
    t.cohorts = [{ id: "class-1", name: "Tuesday", status: "active" }];
    t.cohort_members = [
      { cohort_id: "class-1", user_id: MADE_UP.userId, left_at: null, joined_at: at(-900) },
    ];
    t.class_attendance = [];
    t.sessions = [
      {
        ...{ id: "c-1", cohort_id: "class-1", tutor_id: TUTOR, status: "scheduled" },
        ...{ scheduled_start: at(24), scheduled_end: at(25), duration_minutes: 60 },
        ...{ zoom_join_url: own, recap_email_sent: false, payout_status: "not_eligible" },
      },
    ];
    h.db = memorySupabase(t);
    const ctx = (await studentContextFor(MADE_UP.clerkId))!;
    const seen = [
      (await loadTutorData(staff as never, now)).sessions.find((s) => s.kind === "class")?.joinUrl,
      (await loadClassView("class-1", TUTOR, now))?.sessions[0]?.joinUrl,
      (await loadCalendar(ctx, now)).booked.find((b) => b.kind === "cohort")?.joinUrl,
      (await parent()).find((s) => s.kind === "Cohort class")?.joinUrl,
    ];
    expect(seen).toEqual(Array(4).fill(room));
  });
});

describe("a class whose tutor changed while it runs", () => {
  it("is in the room of the session's tutor on Today, as on the class's page", async () => {
    world([], MINE);
    t.tutor_settings.push({ tutor_user_id: ADMIN, zoom_link: NEW });
    t.cohorts = [{ id: "class-1", name: "Tuesday", status: "active" }];
    t.cohort_members = [];
    t.class_attendance = [];
    t.sessions = [
      {
        ...{ id: "c-1", cohort_id: "class-1", tutor_id: ADMIN, status: "scheduled" },
        ...{ scheduled_start: at(-0.5), scheduled_end: at(0.5), duration_minutes: 60 },
        ...{ zoom_join_url: null, recap_email_sent: false, payout_status: "not_eligible" },
      },
    ];
    h.db = memorySupabase(t);
    const today = (await loadTutorData(staff as never, now)).sessions.find(
      (s) => s.kind === "class"
    );
    expect(today?.joinUrl).toBe(NEW);
    expect((await loadClassView("class-1", TUTOR, now))?.sessions[0]?.joinUrl).toBe(NEW);
  });
});

describe("an outside tutor's own session", () => {
  const own = (join_url: string | null) => ({
    ...{ id: "own-1", tutor_user_id: TUTOR, student_user_id: MADE_UP.userId },
    ...{ starts_at: at(24), minutes: 60, join_url, canceled_at: null, status_sent_at: null },
  });
  const both = async () => {
    const { starts_at, ...rest } = t.tutor_own_sessions[0];
    const rows = [{ ...rest, starts_at }] as never;
    return [
      (await loadTutorData(outside as never, now)).sessions.find((s) => s.kind === "own")?.joinUrl,
      (await ownSessionsOfStudent(MADE_UP.userId, rows))[0]?.join,
    ];
  };
  it.each([
    [NEW, NEW],
    [null, MINE],
  ])("with its own meeting %s, before and after a move Zoom refuses", async (link, room) => {
    world([], MINE);
    t.tutor_own_sessions = [own(link)];
    t.tutor_affiliate_redemptions = [
      {
        ...{ student_user_id: MADE_UP.userId, removed_at: null },
        affiliate_id: "aff",
      },
    ];
    t.tutor_affiliates = [{ id: "aff", tutor_user_id: TUTOR }];
    h.db = memorySupabase(t, { rpc: { move_own_sessions: () => ({ done: "moved" }) } });
    expect(await both()).toEqual([room, room]);
    h.patch.mockResolvedValue(false);
    const session = (await ownSessionById(TUTOR, "own-1"))!;
    const tutor = { userId: TUTOR, zone: "UTC" };
    expect(await moveOwnSessions(tutor, session, at(30), false)).toMatchObject({ ids: ["own-1"] });
    expect(await both()).toEqual([room, room]);
  });
});
