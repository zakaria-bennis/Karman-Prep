// Classes and workshops by Zoom's record alone: from its messages (also late, twice, out of order and missing) to who
// came, who led it, the pay, and what waits on an admin. Made-up people.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));

import { settleSession, waitingSessions } from "./decide";
import { roomStates } from "./room-read";
import { decideRooms, setSeat } from "./rooms";
import { keepVisit } from "./record";

type Row = Record<string, unknown>;
const START = Date.parse("2027-02-05T22:00:00Z");
const at = (m: number) => new Date(START + m * 60_000).toISOString();
/** Just after the class, and after Zoom's last word can have come. */
const SOON = START + 80 * 60_000;
const LATE = START + 200 * 60_000;
let t: Record<string, Row[]>;

const user = (id: string, first: string, last: string, role = "student"): Row => ({
  id,
  first_name: first,
  last_name: last,
  email: `${first.toLowerCase()}@example.com`,
  role,
  hourly_rate: role === "tutor" ? 40 : null,
});
const seat = (user_id: string, o: Row = {}): Row => ({
  cohort_id: "k1",
  user_id,
  joined_at: at(-20_000),
  left_at: null,
  ...o,
});
const klass = (o: Row = {}): Row => ({
  id: "c1",
  cohort_id: "k1",
  tutor_id: "t1",
  status: "scheduled",
  scheduled_start: at(0),
  scheduled_end: at(60),
  duration_minutes: 60,
  zoom_join_url: "https://zoom.us/j/900?pwd=x",
  zoom_meeting_id: null,
  held_at: null,
  payout_status: "not_eligible",
  ...o,
});
const workshop = (o: Row = {}): Row => ({
  id: "w1",
  kind: "workshop",
  title: "Commas",
  host_user_id: "t1",
  starts_at: at(0),
  ends_at: at(60),
  cancelled_at: null,
  join_url: "https://zoom.us/j/900",
  ...o,
});
const world = (o: Record<string, Row[]> = {}) => {
  t = {
    bookings: [],
    sessions: [klass()],
    live_events: [],
    live_event_rsvps: [],
    workshop_held: [],
    session_visits: [],
    session_attendance: [],
    room_visits: [],
    room_outcomes: [],
    class_attendance: [],
    cohorts: [{ id: "k1", name: "Saturday class", tier: "small_group" }],
    cohort_members: [seat("s1"), seat("s2")],
    users: [
      user("s1", "Wyatt", "Cole"),
      user("s2", "June", "Park"),
      user("s3", "Omar", "Reyes"),
      user("t1", "Elena", "Ruiz", "tutor"),
      user("t2", "Sam", "Hale", "tutor"),
      user("a1", "Ada", "Moss", "admin"),
    ],
    tutor_settings: [],
    tutor_rate_changes: [],
    school_members: [],
    tutor_pay_settings: [{ id: true, classes_from: "2027-01-01T00:00:00Z" }],
    ...o,
  };
  h.client = memorySupabase(t).client;
};
const joined = (user_name: string, m: number, more: Row = {}) =>
  keepVisit(
    "meeting.participant_joined",
    { id: 900, participant: { user_name, join_time: at(m), ...more } },
    0
  );
const left = (user_name: string, m: number) =>
  keepVisit(
    "meeting.participant_left",
    { id: 900, participant: { user_name, leave_time: at(m) } },
    0
  );
const waited = (user_name: string, m: number) =>
  keepVisit(
    "meeting.participant_joined_waiting_room",
    { id: 900, participant: { user_name, date_time: at(m) } },
    0
  );
const ended = (m: number) => keepVisit("meeting.ended", { id: 900, end_time: at(m) }, 0);
const marks = () =>
  Object.fromEntries(t.class_attendance.map((m) => [m.student_user_id, m.present]));
const paid = () => t.sessions.filter((s) => s.payout_status === "pending");
const today = async () =>
  (await waitingSessions()).map((w) => [w.what, w.student, w.outcome, w.why] as const);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: LATE });
  world();
});
afterEach(() => void vi.useRealTimers());

describe("a class", () => {
  it("was held: who came is here, who didn't is missed, and its tutor is paid, with no press", async () => {
    await joined("Elena Ruiz", -3);
    await joined("Wyatt Cole", 4);
    await left("Wyatt Cole", 58);
    await ended(61);
    await decideRooms(SOON);
    // paid at once; nobody is missed while a message of Zoom's can still come
    expect(t.sessions[0].held_at).toBeTruthy();
    expect(paid()).toHaveLength(1);
    expect(paid()[0]).toMatchObject({ payout_amount: 40, tutor_id: "t1" });
    expect(marks()).toEqual({ s1: true });
    await decideRooms(LATE);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: true, s2: false });
    expect(t.class_attendance.every((m) => m.marked_by === null)).toBe(true);
    expect(paid()).toHaveLength(1);
    expect(await today()).toEqual([]);
  });

  it("shows its tutor who was there and when", async () => {
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 4);
    await ended(60);
    await decideRooms(LATE);
    const s = (
      await roomStates(h.client as never, [
        { id: "c1", kind: "class", tutorId: "t1", start: at(0), end: at(60) },
      ])
    ).get("c1");
    expect(s).toMatchObject({ checking: false, notHeld: false, asking: [] });
    expect(s?.tutor).toMatchObject({ from: at(0), to: at(60), late: 0 });
    expect(s?.students).toEqual({ s1: { from: at(4), to: at(60), late: 4 } });
  });

  it("nobody came and the tutor waited: held and paid, and everyone missed it", async () => {
    await joined("Elena Ruiz", 0);
    await left("Elena Ruiz", 20);
    await decideRooms(LATE);
    expect(paid()).toHaveLength(1);
    expect(marks()).toEqual({ s1: false, s2: false });
  });

  it("nobody came and the tutor was there five minutes: an admin decides", async () => {
    await joined("Elena Ruiz", 0);
    await left("Elena Ruiz", 5);
    await decideRooms(LATE);
    expect(paid()).toHaveLength(0);
    expect(marks()).toEqual({});
    expect(await today()).toEqual([
      ["class", "Saturday class", "unclear", "The tutor wasn't there for the first 15 minutes"],
    ]);
  });

  it("a name nobody knows: no student is missed by a guess, an admin says it", async () => {
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await joined("iPad (3)", 2);
    await ended(60);
    await decideRooms(LATE);
    expect(paid()).toHaveLength(1);
    expect(marks()).toEqual({ s1: true });
    const [w, ...rest] = await waitingSessions();
    expect(rest).toEqual([]);
    expect(w).toMatchObject({
      what: "seat",
      student: "June Park",
      of: "Saturday class",
      why: "Someone was there under a name we don't know, in Saturday class",
    });
    await expect(settleSession(w.bookingId, "not_held")).rejects.toThrow();
    expect(w.times.other).toMatchObject({ from: at(2) });
    expect(await settleSession(w.bookingId, "missed")).toBe(true);
    expect(marks()).toEqual({ s1: true, s2: false });
    expect(await settleSession(w.bookingId, "held")).toBe(false);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: true, s2: false });
    expect(await today()).toEqual([]);
  });

  it("a stranger at the door is somebody we don't know too", async () => {
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await waited("J", 10);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: true });
    expect(await today()).toHaveLength(1);
  });

  it("a student left at the door is not missed", async () => {
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await waited("June Park", 3);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: true });
    expect(await today()).toEqual([
      [
        "seat",
        "June Park",
        "unclear",
        "The student waited at the door and wasn't let in, in Saturday class",
      ],
    ]);
  });

  it("a first name alone will do when one in the class has it, and not when two do", async () => {
    await joined("Elena Ruiz", 0);
    await joined("June", 1);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: false, s2: true });
    world({
      cohort_members: [seat("s1"), seat("s2"), seat("s4")],
      users: [...t.users, user("s4", "June", "Abbott")],
    });
    await joined("Elena Ruiz", 0);
    await joined("June", 1);
    await decideRooms(LATE);
    expect(marks()).toEqual({});
    expect(await today()).toHaveLength(3);
  });

  it("an admin looking in changes nothing for anyone", async () => {
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await joined("Ada Moss", 5);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: true, s2: false });
    expect(await today()).toEqual([]);
  });

  it("its tutor never came: nobody is paid or missed, and an admin hears", async () => {
    await joined("Wyatt Cole", 1);
    await ended(30);
    await decideRooms(SOON);
    expect(await today()).toEqual([]);
    await decideRooms(LATE);
    expect(paid()).toHaveLength(0);
    expect(marks()).toEqual({});
    expect(await today()).toEqual([["class", "Saturday class", "tutor_absent", null]]);
    const [w] = await waitingSessions();
    await expect(settleSession(w.bookingId, "missed")).rejects.toThrow();
    expect(await today()).toHaveLength(1);
    expect(await settleSession(w.bookingId, "not_held")).toBe(true);
    await decideRooms(LATE);
    expect(t.sessions[0].held_at).toBeNull();
    expect(await today()).toEqual([]);
    const s = await roomStates(h.client as never, [
      { id: "c1", kind: "class", tutorId: "t1", start: at(0), end: at(60) },
    ]);
    expect(s.get("c1")).toMatchObject({ notHeld: true, checking: false });
  });

  it("another tutor led it: an admin says so, and that tutor is paid", async () => {
    await joined("Sam Hale", 0);
    await joined("Wyatt Cole", 1);
    await ended(60);
    await decideRooms(LATE);
    expect(paid()).toHaveLength(0);
    const [w] = await waitingSessions();
    expect(w).toMatchObject({ what: "class", tutor: "Elena Ruiz", led: "Sam Hale" });
    expect(await settleSession(w.bookingId, "held")).toBe(true);
    expect(paid()).toHaveLength(1);
    expect(paid()[0]).toMatchObject({ tutor_id: "t2" });
    // the day is long over, so the others are told apart at once
    expect(marks()).toMatchObject({ s1: true });
  });

  it("Zoom recorded nothing: an admin decides, and nobody is missed by that alone", async () => {
    await decideRooms(SOON);
    expect(await today()).toEqual([]);
    await decideRooms(LATE);
    expect(await today()).toEqual([
      ["class", "Saturday class", "unclear", "Zoom has no record of it"],
    ]);
    const [w] = await waitingSessions();
    await settleSession(w.bookingId, "held");
    expect(paid()).toHaveLength(1);
    await decideRooms(LATE);
    expect(marks()).toEqual({});
  });

  it("who joined the class after it, or left before it, is not in it", async () => {
    world({
      cohort_members: [
        seat("s1"),
        seat("s2", { left_at: at(-10) }),
        seat("s3", { joined_at: at(30) }),
      ],
    });
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: true });
  });

  it("one called off is never decided, and one from before this began neither", async () => {
    world({
      sessions: [klass({ status: "cancelled" }), klass({ id: "c2", cohort_id: "k2" })],
      tutor_pay_settings: [{ id: true, classes_from: at(1) }],
    });
    await decideRooms(LATE);
    expect(t.room_outcomes).toEqual([]);
  });

  it("a mark somebody made before stays as it is", async () => {
    world({
      class_attendance: [
        {
          session_id: "c1",
          student_user_id: "s1",
          present: false,
          marked_by: "t1",
          marked_at: at(61),
        },
      ],
    });
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: false, s2: false });
  });

  it("an admin puts a mark right, and the hourly look leaves it", async () => {
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await decideRooms(LATE);
    const fix = (studentUserId: string) =>
      setSeat({ sessionId: "c1", studentUserId, present: true, by: "a1" });
    expect(await fix("s3")).toBe("That student wasn't in this class.");
    expect(await fix("s2")).toBeNull();
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: true, s2: true });
  });
});

describe("Zoom's messages", () => {
  const full = async () => {
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await left("Wyatt Cole", 59);
    await ended(60);
  };
  it("told twice are one", async () => {
    await full();
    const n = t.room_visits.length;
    await full();
    expect(t.room_visits).toHaveLength(n);
  });

  it("out of order read the same", async () => {
    await ended(60);
    await left("Wyatt Cole", 59);
    await joined("Wyatt Cole", 1);
    await joined("Elena Ruiz", 0);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: true, s2: false });
    expect(paid()).toHaveLength(1);
  });

  it("the word that they came was lost, and that they left was not: here", async () => {
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await left("June Park", 61);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: true, s2: true });
  });

  it("one that came after the class was decided still counts for the student", async () => {
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await decideRooms(LATE);
    expect(marks()).toEqual({ s1: true, s2: false });
    await joined("June Park", 2);
    await decideRooms(LATE + 3_600_000);
    expect(marks()).toEqual({ s1: true, s2: true });
  });

  it("one that shows it was held takes it off the admin's list", async () => {
    await joined("Wyatt Cole", 1);
    await decideRooms(LATE);
    expect(await today()).toHaveLength(1);
    await joined("Elena Ruiz", 0);
    await decideRooms(LATE);
    expect(await today()).toEqual([]);
    expect(paid()).toHaveLength(1);
  });
});

describe("the tutor's own room", () => {
  const own = (link: string, more: Row = {}) => ({
    sessions: [
      klass({ zoom_join_url: null }),
      klass({
        id: "c2",
        cohort_id: "k2",
        zoom_join_url: null,
        scheduled_start: at(60),
        scheduled_end: at(120),
      }),
    ],
    cohorts: [...t.cohorts, { id: "k2", name: "Next class", tier: "small_group" }],
    cohort_members: [seat("s1"), seat("s2"), seat("s3", { cohort_id: "k2" })],
    tutor_settings: [
      {
        tutor_user_id: "t1",
        zoom_link: link,
        zoom_user_id: null,
        zoom_account_email: null,
        ...more,
      },
    ],
  });

  it("holds one class after another: each has its own people", async () => {
    world(own("https://zoom.us/j/900"));
    await joined("Elena Ruiz", -5);
    await joined("Wyatt Cole", 1);
    await joined("Omar Reyes", 58);
    await left("Wyatt Cole", 60.5);
    await ended(121);
    await decideRooms(START + 400 * 60_000);
    expect(t.class_attendance.map((m) => [m.session_id, m.student_user_id, m.present])).toEqual([
      ["c1", "s1", true],
      ["c1", "s2", false],
      ["c2", "s3", true],
    ]);
    expect(paid()).toHaveLength(2);
  });

  it("with a name in its link is known by the account that hosts it", async () => {
    world(own("https://zoom.us/my/elena", { zoom_user_id: "zu1" }));
    await keepVisit(
      "meeting.participant_joined",
      { id: 900, host_id: "zu1", participant: { id: "zu1", user_name: "E", join_time: at(0) } },
      0
    );
    expect(t.room_visits).toContainEqual(
      expect.objectContaining({ session_id: "c1", who: "person", user_id: "t1" })
    );
    world(own("https://zoom.us/my/elena", { zoom_user_id: "zu1" }));
    await keepVisit(
      "meeting.participant_joined",
      { id: 900, host_id: "zu2", participant: {} },
      START
    );
    expect(t.room_visits).toEqual([]);
  });
});

describe("a workshop", () => {
  const spot = (user_id: string): Row => ({ event_id: "w1", user_id, joined_at: null });
  beforeEach(() =>
    world({ sessions: [], live_events: [workshop()], live_event_rsvps: [spot("s1"), spot("s2")] })
  );

  it("was held: its tutor is paid with no press, and who saved a place and came has joined", async () => {
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 2);
    await joined("Some Body", 3);
    await ended(60);
    await decideRooms(SOON);
    await decideRooms(LATE);
    expect(t.workshop_held).toMatchObject([{ event_id: "w1", led_by_user_id: "t1" }]);
    expect(paid()).toMatchObject([{ workshop_id: "w1", tutor_id: "t1", payout_amount: 40 }]);
    expect(t.live_event_rsvps.map((r) => r.joined_at)).toEqual([at(2), null]);
    expect(await today()).toEqual([]);
  });

  it("only people we don't know came, and its tutor: held", async () => {
    await joined("Elena Ruiz", 0);
    await joined("Some Body", 3);
    await decideRooms(LATE);
    expect(paid()).toHaveLength(1);
  });

  it("led by someone else, or by nobody we saw: an admin says who is paid", async () => {
    await joined("Sam Hale", 0);
    await joined("Wyatt Cole", 2);
    await decideRooms(LATE);
    expect(paid()).toHaveLength(0);
    const [w] = await waitingSessions();
    expect(w).toMatchObject({ what: "workshop", student: "Workshop: Commas", led: "Sam Hale" });
    await settleSession(w.bookingId, "held");
    expect(paid()).toMatchObject([{ tutor_id: "t2" }]);
    expect(t.live_events[0].host_user_id).toBe("t2");
  });

  it("with nobody set to lead it is paid once somebody is", async () => {
    world({ sessions: [], live_events: [workshop({ host_user_id: null })] });
    await decideRooms(LATE);
    const [w] = await waitingSessions();
    expect(w.tutor).toBe("Nobody");
    expect(await settleSession(w.bookingId, "held")).toBe(true);
    expect(paid()).toHaveLength(0);
    t.live_events[0].host_user_id = "t1";
    await decideRooms(LATE);
    expect(paid()).toHaveLength(1);
  });
});
