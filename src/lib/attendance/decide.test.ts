// Each way a session can end: who is charged, who is paid, who is told. From Zoom's messages to the hours, the
// pay and the founder's Today, on made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));

import { hoursLedger } from "@/lib/bookings/rules";
import { loadStudentBookings } from "@/lib/bookings/state";
import { payStateOf } from "@/lib/tutor-pay/rules";
import { decideSessions, settleSession, waitingSessions } from "./decide";
import { withAttendance } from "./read";
import { keepVisit } from "./record";

type Row = Record<string, unknown>;
const START = Date.parse("2027-01-05T22:00:00Z");
const at = (m: number) => new Date(START + m * 60_000).toISOString();
/** After Zoom's last word can have come. */
const LATER = START + 200 * 60_000;
let t: Record<string, Row[]>;

const booking = (o: Row = {}): Row => ({
  id: "b1",
  student_id: "s1",
  tutor_id: "t1",
  cohort_id: null,
  session_id: null,
  plan_tier: "private",
  status: "scheduled",
  scheduled_start: at(0),
  scheduled_end: at(60),
  duration_minutes: 60,
  zoom_meeting_id: "900",
  recap_email_sent: false,
  credit_forfeited: false,
  ...o,
});
const world = (bookings: Row[], sessions: Row[] = []) => {
  t = {
    bookings,
    sessions,
    session_visits: [],
    session_attendance: [],
    tokens: [{ id: "k1", assigned_booking_id: "b1", consumed_at: null }],
    users: [
      { id: "s1", first_name: "Wyatt", last_name: "Cole", email: "wyatt@example.com" },
      { id: "s2", first_name: "June", last_name: "Park", email: "june@example.com" },
      {
        id: "t1",
        first_name: "Elena",
        last_name: "Ruiz",
        email: "elena@example.com",
        hourly_rate: 40,
      },
    ],
    tutor_settings: [],
    plan_grants: [],
    private_hour_purchases: [],
    booking_changes: [],
  };
  h.client = memorySupabase(t).client;
};
const rows = async (table: string): Promise<Row[]> =>
  (
    await (h.client as { from: (x: string) => { select: (c: string) => Promise<{ data: Row[] }> } })
      .from(table)
      .select("*")
  ).data;

const joined = (user_name: string, m: number) =>
  keepVisit(
    "meeting.participant_joined",
    { id: 900, participant: { user_name, join_time: at(m) } },
    0
  );
const left = (user_name: string, m: number) =>
  keepVisit(
    "meeting.participant_left",
    { id: 900, participant: { user_name, leave_time: at(m) } },
    0
  );
const ended = (m: number) => keepVisit("meeting.ended", { id: 900, end_time: at(m) }, 0);

/** Where everyone stands: hours used of ten, the tutor's pay, what the screens say, and Today. */
async function stands() {
  const { hours } = await loadStudentBookings(
    h.client as never,
    { studentUuid: "s1", clerkId: "c1", pack: "private-10" },
    LATER,
    { strict: true }
  );
  const [b] = await rows("bookings");
  const pay = (await rows("sessions")).map((s) => [payStateOf(s as never, false), s.payout_amount]);
  const [shown] = await withAttendance(h.client as never, [b as never], LATER);
  return {
    used: hours.used,
    pay,
    shows: (shown as { status: string }).status,
    today: (await waitingSessions()).map((w) => w.outcome),
  };
}

beforeEach(() => world([booking()]));

describe("who is charged, who is paid, who is told", () => {
  it("held, with the student late: the hour is used, and the status makes the pay", async () => {
    await joined("Elena Ruiz", -1);
    await joined("Wyatt Cole", 25);
    await ended(60);
    expect(await decideSessions(LATER)).toBe(1);
    expect(await stands()).toEqual({ used: 1, pay: [], shows: "completed", today: [] });
    expect((await rows("tokens"))[0]).toMatchObject({ consumed_reason: "completed" });
  });

  it("missed: the hour is used, the tutor is paid in full once, and it shows as missed", async () => {
    await joined("Elena Ruiz", 0);
    await left("Elena Ruiz", 16);
    await ended(16);
    await decideSessions(LATER);
    await decideSessions(LATER + 3_600_000);
    expect(await stands()).toEqual({
      used: 1,
      pay: [["approved", 40]],
      shows: "no_show",
      today: [],
    });
  });

  it("the tutor never came: nobody is charged or paid, and the founder is told", async () => {
    await joined("Wyatt Cole", 0);
    await left("Wyatt Cole", 20);
    await decideSessions(LATER);
    expect(await stands()).toEqual({
      used: 0,
      pay: [],
      shows: "not_held",
      today: ["tutor_absent"],
    });
    expect((await rows("tokens"))[0]).toMatchObject({
      assigned_booking_id: null,
      consumed_at: null,
    });
    expect(await settleSession("b1", "not_held")).toBe(true);
    expect(await stands()).toMatchObject({ used: 0, shows: "not_held", today: [] });
  });

  it("the tutor alone with an unknown name: unclear, nobody charged or paid, and he is told", async () => {
    await joined("Elena Ruiz", 0);
    await joined("iPad", 3);
    await ended(60);
    await decideSessions(LATER);
    expect(await stands()).toEqual({ used: 0, pay: [], shows: "unclear", today: ["unclear"] });
  });

  it("Zoom's word that they came was lost, and that they left was not: nobody is charged by a guess", async () => {
    await joined("Elena Ruiz", 0);
    await left("Wyatt Cole", 61);
    await ended(62);
    await decideSessions(LATER);
    expect(await stands()).toEqual({ used: 0, pay: [], shows: "unclear", today: ["unclear"] });
  });

  it("nobody has missed it while a message of Zoom's can still come", async () => {
    await joined("Elena Ruiz", 0);
    await ended(60);
    await decideSessions(START + 180 * 60_000);
    expect(t.session_attendance).toEqual([]);
    await joined("Wyatt Cole", 3);
    await decideSessions(LATER);
    expect(t.bookings[0].status).toBe("completed");
  });

  it("no record at all, as in a tutor's own Zoom: the same", async () => {
    await decideSessions(LATER);
    expect(await stands()).toEqual({ used: 0, pay: [], shows: "unclear", today: ["unclear"] });
    expect((await waitingSessions())[0]).toMatchObject({
      why: "Zoom has no record of it",
      times: { student: null, tutor: null, other: null },
    });
  });

  it("a status sent for a session the student never joined: its pay waits on the founder", async () => {
    world(
      [booking({ session_id: "p1", recap_email_sent: true })],
      [
        {
          id: "p1",
          tutor_id: "t1",
          cohort_id: null,
          status: "completed",
          payout_status: "pending",
          payout_amount: 40,
          pay_held_at: null,
          pay_approved_at: null,
        },
      ]
    );
    await joined("Elena Ruiz", 0);
    await ended(60);
    await decideSessions(LATER);
    expect(await stands()).toEqual({
      used: 0,
      pay: [["held", 40]],
      shows: "unclear",
      today: ["unclear"],
    });
    expect(await settleSession("b1", "held")).toBe(true);
    expect(await stands()).toEqual({
      used: 1,
      pay: [["approved", 40]],
      shows: "completed",
      today: [],
    });
  });
});

describe("the founder decides", () => {
  it.each(["held", "missed"] as const)("%s: a hold he placed by hand stays", async (as) => {
    world(
      [booking({ session_id: "p1", recap_email_sent: true })],
      [
        {
          ...{ id: "p1", tutor_id: "t1", cohort_id: null, status: "completed" },
          ...{ payout_status: "pending", payout_amount: 40, pay_approved_at: null },
          ...{ pay_held_at: at(70), pay_held_for: null },
        },
      ]
    );
    await decideSessions(LATER);
    expect(await settleSession("b1", as)).toBe(true);
    expect(await stands()).toMatchObject({ pay: [["held", 40]], today: [] });
  });
  it("each way, once", async () => {
    await decideSessions(LATER);
    expect(
      await Promise.all([settleSession("b1", "missed"), settleSession("b1", "missed")])
    ).toEqual(expect.arrayContaining([true]));
    expect(await stands()).toEqual({
      used: 1,
      pay: [["approved", 40]],
      shows: "no_show",
      today: [],
    });
    expect(await settleSession("b1", "held")).toBe(false);
  });
  it.each([
    ["pending", true],
    ["requested", "leaving"],
    ["approved", "gone"],
    ["paid", "gone"],
  ])("giving the hour back, with pay that is %s: says whether it had left", async (at, said) => {
    world(
      [booking({ session_id: "p1", recap_email_sent: true })],
      [
        {
          ...{ id: "p1", tutor_id: "t1", cohort_id: null, status: "completed" },
          ...{ payout_status: at, payout_amount: 40, pay_held_at: null, pay_approved_at: null },
        },
      ]
    );
    await decideSessions(LATER);
    expect(await settleSession("b1", "not_held")).toBe(said);
    expect((await waitingSessions()).length).toBe(0);
  });
  it("giving the hour back charges and pays nobody", async () => {
    await decideSessions(LATER);
    await settleSession("b1", "not_held");
    await decideSessions(LATER + 3_600_000);
    expect(await stands()).toEqual({ used: 0, pay: [], shows: "not_held", today: [] });
  });
});

describe("a room", () => {
  it("opened and closed before the start marks nothing", async () => {
    await joined("Elena Ruiz", -40);
    await left("Elena Ruiz", -35);
    await ended(-35);
    expect(await decideSessions(START - 30 * 60_000)).toBe(0);
    expect((await rows("bookings"))[0].status).toBe("scheduled");
    // and the session itself is then read on its own
    await joined("Elena Ruiz", 0);
    await joined("Wyatt Cole", 1);
    await decideSessions(LATER);
    expect((await stands()).shows).toBe("completed");
  });
  it("is not decided while the session runs, or just after", async () => {
    await joined("Elena Ruiz", 0);
    await ended(20);
    expect(await decideSessions(START + 30 * 60_000)).toBe(0);
    expect(await decideSessions(START + 70 * 60_000)).toBe(0);
  });
  it("used again another day tells that day's session only, and a message sent twice is one", async () => {
    world([
      booking(),
      booking({ id: "b2", scheduled_start: at(7 * 1440), scheduled_end: at(7 * 1440 + 60) }),
    ]);
    await joined("Wyatt Cole", 0);
    await joined("Wyatt Cole", 0);
    expect(await rows("session_visits")).toEqual([
      expect.objectContaining({ booking_id: "b1", who: "student", what: "in" }),
    ]);
  });
});

describe("two students one after the other in the same room, by first name alone", () => {
  const next = (o: Row = {}) =>
    booking({ id: "b2", student_id: "s2", scheduled_start: at(60), scheduled_end: at(120), ...o });
  const kept = async () =>
    (await rows("session_visits")).map((v) => `${v.booking_id} ${v.who}`).sort();

  it("are each known, and both sessions are held", async () => {
    world([booking(), next()]);
    await joined("Elena Ruiz", 0);
    await joined("Wyatt", 1);
    await joined("June", 58);
    await left("Wyatt", 60);
    await ended(120);
    await decideSessions(START + 160 * 60_000);
    expect((await rows("bookings")).map((b) => b.status)).toEqual(["completed", "completed"]);
  });

  it("are nobody we know when both have the name, or when they are there at the same time", async () => {
    world([booking(), next()]);
    t.users[1].first_name = "Wyatt";
    await joined("Wyatt", 1);
    expect(await kept()).toEqual(["b1 other", "b2 other"]);
    world([booking(), next({ scheduled_start: at(0), scheduled_end: at(60) })]);
    await joined("Wyatt", 1);
    expect(await kept()).toEqual(["b1 other", "b2 other"]);
  });
});

it("more sessions in a week than one read of the database gives: every one is decided", async () => {
  const many = Array.from({ length: 1001 }, (_, i) =>
    booking({ id: `b${i}`, status: "completed", zoom_meeting_id: null })
  );
  world(many);
  expect(await decideSessions(LATER)).toBe(1001);
});

it("a class: each student is their own, and an unclear one does not wait on the founder", async () => {
  world([
    booking({ cohort_id: "c1", plan_tier: "group" }),
    booking({ id: "b2", student_id: "s2", cohort_id: "c1", plan_tier: "group" }),
  ]);
  await joined("Elena Ruiz", 0);
  await joined("Wyatt Cole", 2);
  await ended(60);
  await decideSessions(LATER);
  expect((await rows("bookings")).map((b) => b.status)).toEqual(["completed", "no_show"]);
  expect(await rows("sessions")).toEqual([]);
  world([booking({ cohort_id: "c1", plan_tier: "group" })]);
  await decideSessions(LATER);
  expect(await waitingSessions()).toEqual([]);
});

it("an hour given back is not one of the hours used", () => {
  const sessions = (["done", "missed", "not_held", "unclear", "canceled"] as const).map(
    (state) => ({
      minutes: 60,
      state,
    })
  );
  expect(hoursLedger({ bought: 10, bonusMinutes: 0, sessions })).toMatchObject({
    used: 2,
    left: 8,
  });
});

describe("in the tutor's own room, which no session has noted", () => {
  const own = (o: Row = {}) => booking({ zoom_meeting_id: null, zoom_join_url: null, ...o });
  const room = (link = "https://us02web.zoom.us/j/900?pwd=x") =>
    (t.tutor_settings = [{ tutor_user_id: "t1", zoom_link: link }]);
  const outcome = async () =>
    Object.fromEntries(
      (await rows("session_attendance")).map((r) => [r.booking_id as string, r.outcome])
    );

  it("is read as in any other: held, missed, and a tutor who never came", async () => {
    world([own()]);
    room();
    await joined("Wyatt Cole", -3);
    await joined("Elena Ruiz", 0);
    await decideSessions(LATER);
    expect(await outcome()).toEqual({ b1: "held" });
    world([own()]);
    room();
    await joined("Elena Ruiz", 0);
    await decideSessions(LATER);
    expect(await outcome()).toEqual({ b1: "missed" });
    world([own()]);
    room();
    await joined("Wyatt Cole", 0);
    await decideSessions(LATER);
    expect(await outcome()).toEqual({ b1: "tutor_absent" });
  });

  it("knows a tutor who stays in it from one student to the next", async () => {
    world([
      own(),
      own({
        id: "b2",
        student_id: "s2",
        scheduled_start: at(60),
        scheduled_end: at(120),
      }),
    ]);
    room();
    await joined("Elena Ruiz", -5);
    await joined("Wyatt Cole", 0);
    await left("Wyatt Cole", 59);
    await joined("June Park", 61);
    await ended(121);
    await decideSessions(START + 160 * 60_000);
    expect(await outcome()).toEqual({ b1: "held", b2: "held" });
  });

  it("counts for nobody in a room of another number, or a session with its own meeting", async () => {
    world([own()]);
    room("https://us02web.zoom.us/j/9001");
    expect(await joined("Elena Ruiz", 0)).toBe(0);
    world([own({ zoom_join_url: "https://us02web.zoom.us/j/123456789" })]);
    room();
    expect(await joined("Elena Ruiz", 0)).toBe(0);
  });
});
