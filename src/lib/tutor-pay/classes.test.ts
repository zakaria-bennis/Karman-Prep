// A class that was held makes one pay record, and from there it is paid as a Private session is. Invented rows, and a
// made-up Stripe.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase, type MemoryOptions } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  client: null as unknown,
  transfer: vi.fn(async (_: { amount: number }) => "tr_1"),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "clerk-t1" }) }));
vi.mock("@/lib/tutor-portal/viewing", () => ({ viewingAs: async () => false }));
vi.mock("@/lib/mail/send", () => ({ sendMail: vi.fn(async () => true) }));
vi.mock("@/lib/billing/alerts", () => ({ alertOnce: vi.fn(async () => {}) }));
vi.mock("@/lib/integrations/stripe/connect", () => ({
  transferToConnectedAccount: h.transfer,
  createPayoutFromConnectedAccount: vi.fn(async () => "po_1"),
  fetchAccountStatus: vi.fn(),
}));

import { actionPayOut } from "@/app/tutor/_portal/payout-actions";
import { payClasses, payClassesHour, unpaidClasses } from "./classes";
import { loadTutorPay } from "./load";

type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;
const NOW = Date.parse("2027-02-10T12:00:00Z");
const held = (over: Row = {}): Row => ({
  id: "s1",
  tutor_id: "t1",
  cohort_id: "c1",
  scheduled_start: "2027-02-09T23:30:00Z",
  scheduled_end: "2027-02-10T00:30:00Z",
  duration_minutes: 60,
  status: "scheduled",
  recap_email_sent: false,
  payout_status: "not_eligible",
  payout_amount: null,
  tutor_hours: null,
  payout_request_id: null,
  pay_approved_at: null,
  pay_held_at: null,
  ...over,
});
const mark = (session_id: string, present = true): Row => ({
  session_id,
  student_user_id: `of-${session_id}`,
  present,
});
const tutor = (id: string, over: Row = {}): Row => ({
  id,
  clerk_id: `clerk-${id}`,
  role: "tutor",
  hourly_rate: 40,
  email: "t@example.invalid",
  stripe_connect_account_id: "acct_1",
  stripe_payouts_enabled: true,
  ...over,
});
const has = (over: Record<string, Row[]> = {}, options: MemoryOptions = {}) => {
  tables = {
    sessions: [held()],
    class_attendance: [mark("s1")],
    cohorts: [{ id: "c1", name: "March", tier: "small_group", tutor_user_id: "t1" }],
    users: [tutor("t1"), tutor("t2", { hourly_rate: 55 })],
    tutor_rate_changes: [],
    school_members: [],
    tutor_pay_settings: [{ id: true, needs_approval: true, classes_from: "2027-01-01T12:00:00Z" }],
    payout_requests: [],
    ...over,
  };
  h.client = memorySupabase(tables, options).client;
};
const pay = () => payClasses(undefined, NOW);
const records = () =>
  tables.sessions
    .filter((s) => s.payout_status !== "not_eligible")
    .map((s) => [s.id, s.tutor_id, s.tutor_hours, s.payout_amount, s.payout_status]);
const why = async () =>
  (await unpaidClasses("2026-12-01T00:00:00Z", NOW)).map((c) => [c.id, c.why]);

beforeEach(() => {
  vi.clearAllMocks();
  has();
});

describe("a class that was held", () => {
  it("is paid its planned hour at the tutor's rate, over midnight too, and leaves the unpaid list", async () => {
    expect(await pay()).toBe(1);
    expect(records()).toEqual([["s1", "t1", 1, 40, "pending"]]);
    expect(await why()).toEqual([]);
  });

  it("is paid the same when nobody came", async () => {
    has({ class_attendance: [mark("s1", false)] });
    await pay();
    expect(records()).toEqual([["s1", "t1", 1, 40, "pending"]]);
  });

  it("is paid once, by two looks at the same moment and by any after it", async () => {
    const made = await Promise.all([pay(), pay(), payClasses(["s1"], NOW)]);
    expect(made.reduce((a, b) => a + b)).toBe(1);
    tables.class_attendance.push({ ...mark("s1"), student_user_id: "late" });
    tables.users[0].hourly_rate = 90;
    expect(await pay()).toBe(0);
    expect(records()).toEqual([["s1", "t1", 1, 40, "pending"]]);
  });

  it("pays whoever taught it, when the class has another tutor since", async () => {
    has({ sessions: [held({ tutor_id: "t2" })] });
    await pay();
    expect(records()).toEqual([["s1", "t2", 1, 55, "pending"]]);
  });

  it("is paid the rate of its day, however late the attendance", async () => {
    has({
      users: [tutor("t1", { hourly_rate: 90 })],
      tutor_rate_changes: [
        {
          id: 1,
          tutor_user_id: "t1",
          was: "42.50",
          role_was: "tutor",
          changed_at: "2027-02-10T09:00:00Z",
        },
      ],
    });
    await pay();
    expect(records()).toEqual([["s1", "t1", 1, 42.5, "pending"]]);
  });

  it("is not in pay while its tutor is on a school's staff, and Money says so beside them", async () => {
    has({ school_members: [{ user_id: "t1" }] });
    await pay();
    expect(records()).toEqual([]);
    expect(await why()).toEqual([["s1", "On a school's staff, so the site doesn't pay them"]]);
    expect((await loadTutorPay(NOW)).tutors.map((t) => [t.id, t.school])).toEqual([
      ["t1", true],
      ["t2", false],
    ]);
  });

  it("is paid to whoever was a tutor on its day, whatever they are now, and Money shows it", async () => {
    const was = (role_was: string) => [
      { id: 1, tutor_user_id: "t1", was: 40, role_was, changed_at: "2027-02-10T09:00:00Z" },
    ];
    has({ users: [tutor("t1", { role: "student" })], tutor_rate_changes: was("tutor") });
    await pay();
    expect(records()).toEqual([["s1", "t1", 1, 40, "pending"]]);
    const { tutors } = await loadTutorPay(NOW);
    expect(tutors.map((t) => [t.id, t.left, t.totals.ready])).toEqual([["t1", true, 40]]);
    // and not to one who became a tutor after it
    has({ tutor_rate_changes: was("admin") });
    await pay();
    expect(records()).toEqual([]);
    expect(await why()).toEqual([["s1", "Taught by an admin"]]);
  });

  it("is paid for its exact planned minutes", async () => {
    has({ sessions: [held({ duration_minutes: 50 })] });
    await pay();
    expect(records()).toEqual([["s1", "t1", 0.83, 33.33, "pending"]]);
  });

  it("is paid when nobody was in it and its tutor said it was held", async () => {
    has({ sessions: [held({ held_at: "2027-02-10T01:00:00Z" })], class_attendance: [] });
    await pay();
    expect(records()).toEqual([["s1", "t1", 1, 40, "pending"]]);
  });

  it("marked as it begins, is paid at its planned end and not before", async () => {
    const begins = Date.parse("2027-02-09T23:31:00Z");
    has({ sessions: [held({ held_at: "2027-02-09T23:30:30Z" })] });
    expect(await payClasses(["s1"], begins)).toBe(0);
    expect(await payClassesHour(Date.parse("2027-02-10T00:29:59Z"))).toBe(0);
    expect(await payClassesHour(Date.parse("2027-02-10T00:30:01Z"))).toBe(1);
  });

  it("shows the rate each was priced at in Money, a class and a Private session alike", async () => {
    const half = { tutor_hours: 1.5, payout_amount: 52.5, payout_status: "pending" };
    has({
      sessions: [
        held({ duration_minutes: 50 }),
        held({ id: "p", cohort_id: null, duration_minutes: 100, ...half }),
      ],
      bookings: [],
    });
    await pay();
    tables.users[0].hourly_rate = 90;
    const [t1] = (await loadTutorPay(NOW)).tutors;
    expect(t1.sessions.map((s) => [s.id, s.rate])).toEqual([
      ["p", 35],
      ["s1", 40],
    ]);
  });

  it("says in Money when nobody came", async () => {
    has({
      sessions: [held(), held({ id: "s2", scheduled_start: "2027-02-08T23:30:00Z" })],
      class_attendance: [
        mark("s1", false),
        mark("s2", false),
        { ...mark("s2"), student_user_id: "b" },
      ],
    });
    await pay();
    const [t1] = (await loadTutorPay(NOW)).tutors;
    expect(t1.sessions.map((s) => [s.id, s.nobody])).toEqual([
      ["s1", true],
      ["s2", false],
    ]);
  });

  it("is paid by the next hour when the first try failed", async () => {
    let down = true;
    has({}, { refuses: (action, table) => down && action === "update" && table === "sessions" });
    expect(await payClassesHour(NOW)).toBe(0);
    expect(records()).toEqual([]);
    down = false;
    expect(await payClassesHour(NOW)).toBe(1);
  });
});

describe("a class with no pay says why", () => {
  it.each([
    ["Called off", { sessions: [held({ status: "cancelled" })] }],
    ["Zoom hasn't shown it was held", { class_attendance: [] }],
    ["The tutor has no rate", { users: [tutor("t1", { hourly_rate: null })] }],
    ["Taught by an admin", { users: [tutor("t1", { role: "admin" })] }],
    ["Not taught by a Karman tutor", { users: [tutor("t1", { role: "affiliate_tutor" })] }],
    [
      "Held before class pay began",
      { tutor_pay_settings: [{ id: true, classes_from: "2027-02-10T00:00:00Z" }] },
    ],
  ])("%s", async (words, over) => {
    has(over as Record<string, Row[]>);
    await pay();
    expect(records()).toEqual([]);
    expect(await why()).toEqual([["s1", words]]);
  });

  it("is paid once the tutor gets a rate", async () => {
    has({ users: [tutor("t1", { hourly_rate: null })] });
    await pay();
    tables.users[0].hourly_rate = 45;
    tables.tutor_rate_changes.push({
      id: 1,
      tutor_user_id: "t1",
      was: null,
      role_was: "tutor",
      changed_at: "2027-02-10T10:00:00Z",
    });
    await pay();
    expect(records()).toEqual([["s1", "t1", 1, 45, "pending"]]);
  });

  it("pays nothing when the day class pay begins can't be read", async () => {
    has({ tutor_pay_settings: [] });
    await expect(pay()).rejects.toThrow();
    expect(await payClassesHour(NOW)).toBe(0);
    expect(records()).toEqual([]);
  });

  it("is not decided while it runs, and a class of the other kind is never in it", async () => {
    has({ sessions: [held({ scheduled_end: "2027-02-10T12:30:00Z" })] });
    await pay();
    expect(await why()).toEqual([]);
    has({ cohorts: [{ id: "c1", name: "Weekly", tier: "group" }] });
    await pay();
    expect(records()).toEqual([]);
    expect(await why()).toEqual([]);
  });
});

it("goes to the tutor's bank like a Private session: not before the approval, not on hold, and once", async () => {
  await pay();
  expect(await actionPayOut("standard")).toEqual({ ok: false, code: "no_eligible_sessions" });
  const [row] = tables.sessions;
  Object.assign(row, { pay_held_at: "2027-02-10T13:00:00Z" });
  expect(await actionPayOut("standard")).toEqual({ ok: false, code: "no_eligible_sessions" });
  Object.assign(row, { pay_held_at: null, pay_approved_at: "2027-02-10T13:00:00Z" });
  expect(await actionPayOut("standard")).toMatchObject({ ok: true, value: { gross_amount: 40 } });
  expect(await pay()).toBe(0);
  expect(await actionPayOut("standard")).toEqual({ ok: false, code: "no_eligible_sessions" });
  expect(h.transfer).toHaveBeenCalledOnce();
  expect(records()).toEqual([["s1", "t1", 1, 40, "paid"]]);
});
